import * as assert from 'assert';
import { By, Key } from 'selenium-webdriver';
import type { Locator, WebElement } from 'selenium-webdriver';
import { VSBrowser, WebView, Workbench } from 'vscode-extension-tester';

async function waitForElement(
  webview: WebView,
  locator: Locator,
  timeoutMs = 20000,
): Promise<WebElement> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      return await webview.findWebElement(locator);
    } catch (error) {
      if (Date.now() > deadline) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}

describe('Code Flow Explorer instrumented UI', function () {
  this.timeout(180000);

  before(async () => {
    await VSBrowser.instance.waitForWorkbench();
    const workbench = new Workbench();
    const editorView = workbench.getEditorView();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        await workbench.executeCommand('iKanban: Open Code Flow Explorer');
      } catch {
        await VSBrowser.instance.driver.actions().sendKeys(Key.ESCAPE).perform();
      }
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        const tabs = await editorView.getOpenTabs();
        const titles = await Promise.all(tabs.map((tab) => tab.getTitle()));
        if (titles.includes('iKanban')) {
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    throw new Error('The iKanban Code Flow panel did not open after retries.');
  });

  it('opens the project and reading workspace through the real command', async () => {
    const webview = new WebView();
    await webview.switchToFrame(30000);
    try {
      const heading = await webview.findWebElement(By.css('.cf-header h1'));
      assert.strictEqual(await heading.getText(), 'Code Flow Explorer');
      const files = await webview.findWebElement(By.css('.cf-project h2'));
      assert.strictEqual(await files.getText(), 'Files');
      const projectPane = await webview.findWebElement(By.css('.cf-project-pane'));
      assert.ok(await projectPane.isDisplayed());
      await VSBrowser.instance.takeScreenshot('codeflow-project-explorer');
    } finally {
      await webview.switchBack();
    }
  });

  it('explores a Dart flow, graph, pinned reading and focus mode', async () => {
    const webview = new WebView();
    await webview.switchToFrame(30000);
    try {
      await (
        await webview.findWebElement(
          By.xpath("//button[normalize-space()='dart-flow']"),
        )
      ).click();
      await (
        await webview.findWebElement(By.xpath("//button[normalize-space()='lib']"))
      ).click();
      await (
        await waitForElement(
          webview,
          By.xpath("//button[.//span[normalize-space()='payment_cubit.dart']]"),
          20000,
        )
      ).click();
      await (
        await waitForElement(
          webview,
          By.xpath("//button[.//span[normalize-space()='registerPayment']]"),
          30000,
        )
      ).click();
      await (
        await webview.findWebElement(
          By.xpath("//button[normalize-space()='Explore Calls']"),
        )
      ).click();
      await waitForElement(webview, By.css('.cf-tree-row'), 30000);
      await VSBrowser.instance.takeScreenshot('codeflow-dart-flow');

      await (
        await waitForElement(
          webview,
          By.xpath("//button[.//span[normalize-space()='call']]"),
          20000,
        )
      ).click();
      await (
        await webview.findWebElement(
          By.xpath("//div[@aria-label='Selected path']//button[normalize-space()='registerPayment']"),
        )
      ).click();
      await (
        await webview.findWebElement(By.xpath("//button[@aria-label='Back']"))
      ).click();
      await (
        await webview.findWebElement(By.xpath("//button[@aria-label='Forward']"))
      ).click();
      await VSBrowser.instance.takeScreenshot('codeflow-breadcrumbs-history');

      await (
        await webview.findWebElement(By.xpath("//button[normalize-space()='Graph']"))
      ).click();
      await waitForElement(webview, By.css('.cf-graph'), 20000);
      await VSBrowser.instance.takeScreenshot('codeflow-graph-mode');

      await (
        await webview.findWebElement(
          By.xpath("//button[normalize-space()='Pin Function']"),
        )
      ).click();
      await (
        await webview.findWebElement(By.xpath("//button[normalize-space()='Reading']"))
      ).click();
      await waitForElement(webview, By.css('.cf-reading'), 20000);
      await VSBrowser.instance.takeScreenshot('codeflow-reading-mode');

      await (
        await webview.findWebElement(By.xpath("//button[normalize-space()='Focus']"))
      ).click();
      await waitForElement(webview, By.css('.cf-body-focus'), 20000);
      await VSBrowser.instance.takeScreenshot('codeflow-focus-mode');
      await (
        await webview.findWebElement(By.xpath("//button[normalize-space()='Focus']"))
      ).click();
    } finally {
      await webview.switchBack();
    }
  });

  it('shows the source reader and reading controls after a flow starts', async () => {
    const webview = new WebView();
    await webview.switchToFrame(30000);
    try {
      const reading = await webview.findWebElement(
        By.xpath("//button[normalize-space()='Reading']"),
      );
      assert.ok(await reading.isDisplayed());
      const focus = await webview.findWebElement(
        By.xpath("//button[normalize-space()='Focus']"),
      );
      assert.ok(await focus.isDisplayed());
      await VSBrowser.instance.takeScreenshot('codeflow-reading-controls');
    } finally {
      await webview.switchBack();
    }
  });
});
