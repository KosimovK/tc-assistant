const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  const testPagePath = 'file://' + path.resolve(__dirname, 'clean_test_page.html');
  await page.goto(testPagePath);

  // Read content.js
  const contentScript = fs.readFileSync(path.resolve(__dirname, '../content.js'), 'utf8');

  // Inject and execute
  // content.js returns a string: "Here is the Clean JSON context..."
  const resultString = await page.evaluate(contentScript);

  console.log('--- Result String ---');
  console.log(resultString);
  console.log('---------------------');

  // Parse JSON
  const jsonStart = resultString.indexOf('{');
  const jsonPart = resultString.substring(jsonStart);
  const data = JSON.parse(jsonPart);

  // Assertions
  const elements = data.interactiveElements;

  // 1. Button
  const btn = elements.find(el => el.id === 'btnSave');
  if (!btn || btn.type !== 'button' || btn.text !== 'Save') throw new Error('Failed: Save button');

  // 2. Link
  const link = elements.find(el => el.id === 'linkHome');
  if (!link || link.type !== 'link' || link.text !== 'Home') throw new Error('Failed: Home link');

  // 3. Input
  const input = elements.find(el => el.id === 'username');
  if (!input || input.inputType !== 'text' || input.required !== true || input.label !== 'Username') throw new Error('Failed: Username input');

  // 4. Select
  const select = elements.find(el => el.id === 'country');
  if (!select || select.type !== 'select' || !select.options.includes('USA')) throw new Error('Failed: Country select');

  // 5. Textarea
  const area = elements.find(el => el.id === 'comments');
  if (!area || area.type !== 'textarea' || area.label !== 'Comments') throw new Error('Failed: Comments textarea');

  // 6. Role Button
  // Expecting "X" as the visible text, or "Close" if aria-label prioritized.
  // My scraper prioritizes innerText.
  const roleBtn = elements.find(el => el.text === 'X');
  if (!roleBtn || roleBtn.type !== 'button') throw new Error('Failed: Role button');

  // 7. Verify Hidden Elements Skipped
  const hiddenBtn = elements.find(el => el.text === 'Hidden Button');
  if (hiddenBtn) throw new Error('Failed: Hidden button was NOT skipped');

  const hiddenInput = elements.find(el => el.value === 'Hidden Input');
  if (hiddenInput) throw new Error('Failed: Hidden input was NOT skipped');

  console.log('VERIFICATION PASSED: Clean JSON extraction works correctly.');
  await browser.close();
})();
