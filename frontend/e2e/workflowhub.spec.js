import { test, expect } from "@playwright/test";

const PASSWORD = "Str0ngPass!23";

// Each test gets its own user so tests never see each other's items.
function uniqueUsername() {
  return `e2e_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

async function registerAndLogin(page, username = uniqueUsername()) {
  await page.goto("/");
  await page.getByRole("button", { name: "Need an account? Register" }).click();
  await page.getByPlaceholder("Username").fill(username);
  await page.getByPlaceholder("Email").fill(`${username}@example.com`);
  await page.getByPlaceholder("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Register" }).click();
  await expect(page.getByText(`Signed in as ${username}`)).toBeVisible();
  return username;
}

async function addItem(page, title, description = "") {
  await page.getByPlaceholder("Title").fill(title);
  await page.getByPlaceholder("Description").fill(description);
  await page.getByRole("button", { name: "Add item" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

const itemCard = (page, title) =>
  page.locator("li.item").filter({ has: page.getByRole("heading", { name: title }) });

test.describe("Authentication", () => {
  test("a new user can register and is signed in", async ({ page }) => {
    await registerAndLogin(page);
    await expect(page.getByText("No workflow items yet.")).toBeVisible();
  });

  test("login with a wrong password shows an error", async ({ page }) => {
    await page.goto("/");
    await page.getByPlaceholder("Username").fill("nobody_here");
    await page.getByPlaceholder("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByText("Invalid username or password.")).toBeVisible();
  });

  test("a user can log out and log back in", async ({ page }) => {
    const username = await registerAndLogin(page);
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();

    await page.getByPlaceholder("Username").fill(username);
    await page.getByPlaceholder("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByText(`Signed in as ${username}`)).toBeVisible();
  });
});

test.describe("Workflow items", () => {
  test.beforeEach(async ({ page }) => {
    await registerAndLogin(page);
  });

  test("create a workflow item", async ({ page }) => {
    await addItem(page, "Write project report", "Draft the CI/CD section");
    const card = itemCard(page, "Write project report");
    await expect(card.getByText("Draft the CI/CD section")).toBeVisible();
    await expect(card.getByRole("combobox")).toHaveValue("pending");
  });

  test("a title that is too short shows a validation error", async ({ page }) => {
    await page.getByPlaceholder("Title").fill("ab");
    await page.getByRole("button", { name: "Add item" }).click();
    await expect(page.getByText("Title must be at least 3 characters long.")).toBeVisible();
    await expect(page.locator("li.item")).toHaveCount(0);
  });

  test("change the status of an item", async ({ page }) => {
    await addItem(page, "Review pull request");
    const card = itemCard(page, "Review pull request");

    await card.getByRole("combobox").selectOption("in_progress");
    await expect(card).toHaveClass(/in_progress/);

    await card.getByRole("combobox").selectOption("completed");
    await expect(card).toHaveClass(/completed/);

    // The new status is saved on the server, so it survives a reload
    await page.reload();
    await expect(itemCard(page, "Review pull request").getByRole("combobox")).toHaveValue("completed");
  });

  test("edit an item's title and description", async ({ page }) => {
    await addItem(page, "Old title", "Old description");
    // In edit mode the heading is replaced by inputs, so locate the card by position
    const card = page.locator("li.item").first();

    await card.getByRole("button", { name: "Edit" }).click();
    await card.locator("input").fill("New title");
    await card.locator("textarea").fill("New description");
    await card.getByRole("button", { name: "Save" }).click();

    await expect(page.getByRole("heading", { name: "New title" })).toBeVisible();
    await expect(page.getByText("New description")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Old title" })).toHaveCount(0);
  });

  test("editing a title to be too short shows an error and stays in edit mode", async ({ page }) => {
    await addItem(page, "Valid title");
    const card = page.locator("li.item").first();

    await card.getByRole("button", { name: "Edit" }).click();
    await card.locator("input").fill("ab");
    await card.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText("Title must be at least 3 characters long.")).toBeVisible();
    // The form stays open so the user can fix the title
    await expect(card.locator("input")).toHaveValue("ab");

    await card.locator("input").fill("Fixed title");
    await card.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("heading", { name: "Fixed title" })).toBeVisible();
    await expect(page.getByText("Title must be at least 3 characters long.")).toHaveCount(0);
  });

  test("cancelling an edit discards changes and clears the error", async ({ page }) => {
    await addItem(page, "Original title");
    const card = page.locator("li.item").first();

    await card.getByRole("button", { name: "Edit" }).click();
    await card.locator("input").fill("ab");
    await card.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Title must be at least 3 characters long.")).toBeVisible();

    await card.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText("Title must be at least 3 characters long.")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Original title" })).toBeVisible();

    // Opening the editor again shows the saved title, not the rejected one
    await card.getByRole("button", { name: "Edit" }).click();
    await expect(card.locator("input")).toHaveValue("Original title");
  });

  test("filter items by status", async ({ page }) => {
    await addItem(page, "Pending task");
    await addItem(page, "Finished task");
    await itemCard(page, "Finished task").getByRole("combobox").selectOption("completed");
    await expect(itemCard(page, "Finished task")).toHaveClass(/completed/);

    const filter = page.locator(".filter select");

    await filter.selectOption("completed");
    await expect(page.getByRole("heading", { name: "Finished task" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pending task" })).toHaveCount(0);

    await filter.selectOption("pending");
    await expect(page.getByRole("heading", { name: "Pending task" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Finished task" })).toHaveCount(0);

    await filter.selectOption("");
    await expect(page.locator("li.item")).toHaveCount(2);
  });

  test("delete an item after confirming", async ({ page }) => {
    await addItem(page, "Temporary item");
    page.once("dialog", (dialog) => dialog.accept());
    await itemCard(page, "Temporary item").getByRole("button", { name: "Delete" }).click();

    await expect(page.getByRole("heading", { name: "Temporary item" })).toHaveCount(0);
    await expect(page.getByText("No workflow items yet.")).toBeVisible();
  });

  test("users only see their own items", async ({ page }) => {
    await addItem(page, "Private item");
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();

    await registerAndLogin(page);
    await expect(page.getByText("No workflow items yet.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Private item" })).toHaveCount(0);
  });
});
