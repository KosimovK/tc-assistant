const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  const testPagePath = 'file://' + path.resolve(__dirname, 'test_page.html');
  await page.goto(testPagePath);

  // Read content.js
  const contentScript = fs.readFileSync(path.resolve(__dirname, '../content.js'), 'utf8');

  // Inject and execute
  // content.js is an IIFE, so it executes and returns the result.
  const result = await page.evaluate(contentScript);

  console.log('Scraped Result:', JSON.stringify(result, null, 2));

  // Assertions
  const elements = result.elements;

  // 1. Aria-label Button
  const btn1 = elements.find(el => el.label === 'Submit Form');
  if (!btn1 || btn1.type !== 'Button') throw new Error('Failed: Aria-label button not found correctly');
  console.log('PASS: Aria-label Button found');

  // 2. InnerText Button
  const btn2 = elements.find(el => el.label === 'Cancel');
  if (!btn2 || btn2.type !== 'Button') throw new Error('Failed: InnerText button not found correctly');
  console.log('PASS: InnerText Button found');

  // 3. Label for Input (Required)
  const input1 = elements.find(el => el.label.includes('Username'));
  if (!input1 || input1.required !== 'Yes' || !input1.type.includes('Input')) throw new Error('Failed: Username input not found or incorrect required status');
  console.log('PASS: Username Input found');

  // 4. Placeholder Input
  const input2 = elements.find(el => el.label === 'Search Query');
  if (!input2 || input2.required !== 'No') throw new Error('Failed: Placeholder input not found');
  console.log('PASS: Placeholder Input found');

  // 5. Aria-required Input
  const input3 = elements.find(el => el.label === 'Email');
  if (!input3 || input3.required !== 'Yes') throw new Error('Failed: Aria-required input not found');
  console.log('PASS: Aria-required Input found');

  // 6. Link
  const link = elements.find(el => el.label === 'Learn More');
  if (!link || link.type !== 'Link') throw new Error('Failed: Link not found');
  console.log('PASS: Link found');

  // 7. Role Button
  const roleBtn = elements.find(el => el.label === 'Custom Action');
  if (!roleBtn || roleBtn.type !== 'Button') throw new Error('Failed: Role Button not found');
  console.log('PASS: Role Button found');

  // 8. Select
  const select = elements.find(el => el.label === 'Country');
  if (!select || select.type !== 'Select') throw new Error('Failed: Select not found');
  console.log('PASS: Select found');

  // 9. Textarea (Wrapped Label)
  // Wrapped label text might include newlines/spaces, need flexible check
  const textarea = elements.find(el => el.type === 'Textarea');
  // Trimmed in content.js
  if (!textarea || !textarea.label.includes('Comments')) throw new Error('Failed: Textarea not found or label incorrect');
  console.log('PASS: Textarea found');

  await browser.close();
  console.log('ALL TESTS PASSED');
})();
