import { expect, readPlanEntries, readUserTasks, test } from "./fixtures";
import type { Page } from "@playwright/test";

const initialDate = "2026-02-10";
const nextDate = "2026-02-11";

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date(`${initialDate}T12:00:00.000Z`) });
});

async function assertNoHorizontalOverflow(page: Page) {
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
  }));

  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
}

async function registerAccount(
  page: Page,
  user: { name: string; email: string; password: string },
) {
  await page.goto("/register");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await page.getByLabel("Full name").fill(user.name);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByLabel("Confirm password").fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

async function createTask(page: Page, title: string) {
  await page.goto("/tasks");
  await page.getByRole("button", { name: "Add a task" }).click();

  const dialog = page.getByRole("dialog", { name: "Add a task" });
  await dialog.getByLabel("Title").fill(title);
  await dialog.locator("summary").click();
  await dialog.getByLabel("Description").fill(`Details for ${title}`);
  await dialog.getByRole("combobox", { name: "Priority" }).click();
  await page.getByRole("option", { name: "Medium" }).click();
  await dialog.getByRole("button", { name: "Create task" }).click();

  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("heading", { name: title, level: 3 }),
  ).toBeVisible();
}

async function addRecommendation(page: Page, title: string) {
  const recommendationList = page.getByRole("list", {
    name: "Task recommendations",
  });
  const recommendation = recommendationList
    .getByRole("listitem")
    .filter({ hasText: title });

  await recommendation
    .getByRole("button", { name: "Add to today's plan" })
    .click();

  await expect(
    page
      .getByRole("list", { name: "Today's planned tasks" })
      .getByRole("heading", { name: title }),
  ).toBeVisible();
}

test("registers, protects routes, signs out and signs back in", async ({
  page,
  testUser,
}, testInfo) => {
  await page.goto("/today");
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();

  await page.goto("/register");
  await page.keyboard.press("Tab");
  await expect(page.locator("#name")).toBeFocused();
  const focusRing = await page.locator("#name").evaluate((element) => {
    return getComputedStyle(element).boxShadow;
  });
  expect(focusRing).toContain("3px");
  await assertNoHorizontalOverflow(page);

  await registerAccount(page, testUser);
  await assertNoHorizontalOverflow(page);

  await page.goto("/settings");
  await expect(page.getByLabel("Name")).toBeVisible();
  await assertNoHorizontalOverflow(page);

  await page.goto("/today");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await assertNoHorizontalOverflow(page);

  if (testInfo.project.name === "mobile-chromium") {
    const mobileNavigation = page.locator(
      'nav[aria-label="Primary navigation"]:visible',
    );
    const linkSizes = await mobileNavigation.locator("a").evaluateAll((links) =>
      links.map((link) => {
        const bounds = link.getBoundingClientRect();
        return { width: bounds.width, height: bounds.height };
      }),
    );
    expect(linkSizes.length).toBeGreaterThan(0);
    expect(
      linkSizes.every(({ width, height }) => width >= 44 && height >= 44),
    ).toBe(true);

    await mobileNavigation.getByRole("link", { name: "My Tasks" }).click();
  } else {
    await page.goto("/tasks");
  }

  await expect(page).toHaveURL(/\/tasks$/);
  await assertNoHorizontalOverflow(page);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email").fill(testUser.email);
  await page.getByLabel("Password").fill(testUser.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("creates, edits, completes and deletes tasks through the browser", async ({
  page,
  testUser,
}) => {
  await registerAccount(page, testUser);

  const originalTitle = "Browser task lifecycle";
  const updatedTitle = "Updated browser task";
  await createTask(page, originalTitle);

  await page.getByRole("button", { name: `Edit ${originalTitle}` }).click();
  const editDialog = page.getByRole("dialog", { name: "Edit task" });
  await editDialog.getByLabel("Title").fill(updatedTitle);
  await editDialog.getByLabel("Description").fill("Updated task details");
  await editDialog.getByLabel("Due date").fill("2026-02-12");
  await editDialog.getByRole("combobox", { name: "Priority" }).click();
  await page.getByRole("option", { name: "High" }).click();
  await editDialog.getByRole("button", { name: "Save changes" }).click();

  await expect(editDialog).toBeHidden();
  await expect(
    page.getByRole("heading", { name: updatedTitle, level: 3 }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: updatedTitle, level: 3 }),
  ).toBeVisible();

  const updatedTask = (await readUserTasks(testUser.email)).find(
    (task) => task.title === updatedTitle,
  );
  expect(updatedTask).toMatchObject({
    priority: "high",
    dueDate: "2026-02-12",
    status: "open",
  });

  await page
    .getByRole("button", { name: `Complete task: ${updatedTitle}` })
    .click();
  await expect(
    page.getByRole("heading", { name: updatedTitle, level: 3 }),
  ).toHaveCount(0);
  await page.goto("/completed");
  await expect(page.getByText(updatedTitle, { exact: true })).toBeVisible();

  const deleteTitle = "Task to delete";
  await createTask(page, deleteTitle);
  await page.getByRole("button", { name: `Delete ${deleteTitle}` }).click();
  const deleteDialog = page.getByRole("alertdialog", {
    name: "Delete task permanently?",
  });
  await expect(deleteDialog).toContainText("This can't be undone.");
  await deleteDialog
    .getByRole("button", { name: "Delete permanently" })
    .click();
  await expect(
    page.getByRole("heading", { name: deleteTitle, level: 3 }),
  ).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: deleteTitle, level: 3 }),
  ).toHaveCount(0);
  await expect(
    (await readUserTasks(testUser.email)).some(
      (task) => task.title === deleteTitle,
    ),
  ).toBe(false);
});

test("persists plan order, completion, removal and idempotent next-day carry-forward", async ({
  page,
  testUser,
}) => {
  await registerAccount(page, testUser);

  const completedTitle = "Plan task completed";
  const carryViaReviewTitle = "Plan task carried from review";
  const carryViaRecommendationTitle = "Plan task recommended tomorrow";
  const removedTitle = "Plan task removed";

  for (const title of [
    completedTitle,
    carryViaReviewTitle,
    carryViaRecommendationTitle,
    removedTitle,
  ]) {
    await createTask(page, title);
  }

  await page.goto("/today");
  await expect(
    page.getByRole("heading", { name: "Recommended for today" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create today's plan" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Today's plan is ready." }),
  ).toBeVisible();

  for (const title of [
    completedTitle,
    carryViaReviewTitle,
    carryViaRecommendationTitle,
    removedTitle,
  ]) {
    await addRecommendation(page, title);
  }

  const plannedList = page.getByRole("list", {
    name: "Today's planned tasks",
  });
  const initialOrder = await plannedList
    .getByRole("heading", { level: 3 })
    .allTextContents();
  expect(initialOrder).toHaveLength(4);
  const firstTitle = initialOrder[0];
  const secondTitle = initialOrder[1];
  expect(firstTitle).toBeTruthy();
  expect(secondTitle).toBeTruthy();

  await plannedList
    .getByRole("button", { name: `Move ${firstTitle} down` })
    .click();
  const reorderedTitles = [secondTitle, firstTitle, ...initialOrder.slice(2)];
  await expect(plannedList.getByRole("heading", { level: 3 })).toHaveText(
    reorderedTitles,
  );

  const removedRow = plannedList
    .getByRole("listitem")
    .filter({ hasText: removedTitle });
  await removedRow.getByRole("button", { name: "Remove from plan" }).click();
  const removeDialog = page.getByRole("alertdialog", {
    name: "Remove from today's plan?",
  });
  await removeDialog.getByRole("button", { name: "Remove from plan" }).click();
  await expect(
    plannedList.getByRole("heading", { name: removedTitle }),
  ).toHaveCount(0);

  await plannedList
    .getByRole("button", { name: `Complete task: ${completedTitle}` })
    .click();
  await expect(
    plannedList.getByRole("button", {
      name: `Completed task: ${completedTitle}`,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Confirm plan" }).click();
  await expect(page.getByText("Today's plan is confirmed.")).toBeVisible();
  await page.reload();

  const expectedSourceOrder = reorderedTitles.filter(
    (title) => title !== removedTitle,
  );
  await expect(
    page
      .getByRole("list", { name: "Today's planned tasks" })
      .getByRole("heading", { level: 3 }),
  ).toHaveText(expectedSourceOrder);

  const originalTasks = await readUserTasks(testUser.email);
  const sourceEntries = await readPlanEntries(testUser.email, initialDate);
  expect(sourceEntries).toHaveLength(4);

  const sourceTaskByTitle = new Map(
    originalTasks.map((task) => [task.title, task]),
  );
  const taskId = (title: string) => {
    const task = sourceTaskByTitle.get(title);

    if (!task) {
      throw new Error(`The browser test task "${title}" was not persisted.`);
    }

    return task.id;
  };

  expect(
    sourceEntries.find((entry) => entry.taskId === taskId(completedTitle))
      ?.planStatus,
  ).toBe("completed");
  expect(
    sourceEntries.find((entry) => entry.taskId === taskId(removedTitle))
      ?.planStatus,
  ).toBe("skipped");
  expect(
    sourceEntries.find((entry) => entry.taskId === taskId(carryViaReviewTitle))
      ?.planStatus,
  ).toBe("planned");

  await page.goto("/review");
  const reviewDate = page.getByLabel("Review date");
  await expect(reviewDate).toHaveValue(initialDate);
  const reviewTask = page
    .getByRole("listitem")
    .filter({ hasText: carryViaReviewTitle });
  await reviewTask
    .getByRole("button", { name: "Carry forward to tomorrow" })
    .click();
  await expect(
    reviewTask.getByRole("button", { name: "Added to tomorrow's plan" }),
  ).toBeDisabled();

  await page.reload();
  await expect(page.getByLabel("Review date")).toHaveValue(initialDate);
  const retriedReviewTask = page
    .getByRole("listitem")
    .filter({ hasText: carryViaReviewTitle });
  await retriedReviewTask
    .getByRole("button", { name: "Carry forward to tomorrow" })
    .click();
  await expect(
    retriedReviewTask.getByRole("button", {
      name: "Added to tomorrow's plan",
    }),
  ).toBeDisabled();

  await page.clock.setFixedTime(new Date(`${nextDate}T12:00:00.000Z`));
  await page.goto("/today");
  await expect(page.locator("header time")).toHaveAttribute(
    "dateTime",
    nextDate,
  );
  const nextPlanList = page.getByRole("list", {
    name: "Today's planned tasks",
  });
  await expect(
    nextPlanList.getByRole("heading", { name: carryViaReviewTitle }),
  ).toBeVisible();

  const recommendationList = page.getByRole("list", {
    name: "Task recommendations",
  });
  const carriedRecommendation = recommendationList
    .getByRole("listitem")
    .filter({ hasText: carryViaRecommendationTitle });
  await expect(
    carriedRecommendation.getByText("Carried forward"),
  ).toBeVisible();
  await expect(
    recommendationList.getByRole("listitem").filter({
      hasText: completedTitle,
    }),
  ).toHaveCount(0);
  await expect(
    recommendationList.getByRole("listitem").filter({ hasText: removedTitle }),
  ).toHaveCount(0);
  await carriedRecommendation
    .getByRole("button", { name: "Add to today's plan" })
    .click();

  await page.reload();
  await expect(
    page
      .getByRole("list", { name: "Today's planned tasks" })
      .getByRole("heading", { name: carryViaRecommendationTitle }),
  ).toBeVisible();

  const nextEntries = await readPlanEntries(testUser.email, nextDate);
  expect(nextEntries).toHaveLength(2);
  expect(new Set(nextEntries.map((entry) => entry.taskId)).size).toBe(2);
  expect(
    nextEntries.find((entry) => entry.taskId === taskId(carryViaReviewTitle)),
  ).toMatchObject({ carriedForward: true, planStatus: "planned" });
  expect(
    nextEntries.find(
      (entry) => entry.taskId === taskId(carryViaRecommendationTitle),
    ),
  ).toMatchObject({ carriedForward: true, planStatus: "planned" });
  expect(
    nextEntries.some(
      (entry) =>
        entry.taskId === taskId(completedTitle) ||
        entry.taskId === taskId(removedTitle),
    ),
  ).toBe(false);
  expect(await readUserTasks(testUser.email)).toHaveLength(4);
});
