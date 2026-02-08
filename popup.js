document.addEventListener('DOMContentLoaded', () => {
  const generateBtn = document.getElementById('generate-btn');
  const successMsg = document.getElementById('success-msg');

  generateBtn.addEventListener('click', async () => {
    // 1. Get active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) {
      console.error('No active tab found');
      return;
    }

    try {
      // 2. Inject script
      const result = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });

      // 3. Process result
      if (result && result[0] && result[0].result) {
        const data = result[0].result;
        const formattedText = formatData(data);

        // 4. Copy to clipboard
        await navigator.clipboard.writeText(formattedText);

        // 5. Show success
        successMsg.textContent = "Success! Copied to clipboard";
        successMsg.classList.remove('hidden');

        // Optional: Hide after 3 seconds to keep UI clean
        setTimeout(() => {
          successMsg.classList.add('hidden');
        }, 3000);
      } else {
        console.error('Script injection failed or returned no data');
        successMsg.textContent = "Error: Could not extract data";
        successMsg.style.color = "red";
        successMsg.classList.remove('hidden');
      }
    } catch (err) {
      console.error('Error executing script:', err);
      successMsg.textContent = "Error: " + err.message;
      successMsg.style.color = "red";
      successMsg.classList.remove('hidden');
    }
  });

  function formatData(data) {
    const elementsList = data.elements.map(el => {
      // Format: - [Type] "Label" (Required: Yes/No)
      return `- [${el.type}] "${el.label}" (Required: ${el.required})`;
    }).join('\n');

    return `ROLE:
Act as a Senior QA Automation Engineer and Test Architect.

INPUT DATA:
1. I will upload a screenshot of the screen (wait for my upload).
2. Here is the DOM Structure and metadata scraped from the page:
   - Page Title: ${data.title}
   - URL: ${data.url}
   - Interactive Elements Found:
${elementsList}

YOUR TASK:
Analyze the screenshot and the DOM data to design a high-coverage Test Suite.
You must apply the following Test Design Techniques:
1. Visual Validation: Compare the screenshot vs DOM. If an element is in the DOM but not visible (or disabled) in the screenshot, create a test to verify its state.
2. Boundary Value Analysis (BVA): For any numeric input found, explicitly generate tests for Boundary-1, Boundary, Boundary+1.
3. Equivalence Partitioning: Group inputs into valid and invalid classes (e.g., specific dates, special characters in text fields).
4. Error Guessing: Target "Required" fields with empty/null inputs.

OUTPUT FORMAT (STRICT):
You must output a single CSV code block compatible with Azure DevOps Bulk Import.
Do not include conversational filler text. Only the CSV.

CSV SPECIFICATIONS:
- Columns: ID, Work Item Type, Title, Test Step, Step Action, Step Expected, Area Path, Iteration Path, Assigned To, State, Priority
- Logic: Use a specific multi-row format for each Test Case.
  - Row 1 (The Test Case Header): Must contain Title, Area Path, Iteration, Assigned To, State, Priority. The 'Test Step', 'Step Action', and 'Step Expected' columns must be EMPTY.
  - Row 2+ (The Steps): Must contain the Step Number in 'Test Step', plus 'Step Action' and 'Step Expected'. The Title, Area, and Iteration columns must be EMPTY.

HARDCODED VALUES:
- ID: (Leave completely blank)
- Work Item Type: "Test Case"
- Title Schema: "[Angular] - Maintenance - Work Rules - Work Rules - ${data.title} - [Test Name]"
- Area Path: "Harmony SaaS\\eHarmony New\\AngularMigration\\Maintenance"
- Iteration Path: "Harmony SaaS\\QA\\Future"
- Assigned To: "Kamoliddin Kosimov <SYNEL\\kamoliddink>"
- Priority: "2"
- State: "Design"

EXAMPLE ROW DATA (Follow this pattern):
ID,Work Item Type,Title,Test Step,Step Action,Step Expected,Area Path,Iteration Path,Assigned To,State,Priority
,Test Case,"[Angular]... - Verify Save",,,,"Harmony SaaS...","Harmony SaaS...","Kamoliddin...","Design","2"
,,,"1","Click Save","Data is saved",,,,,`;
  }
});
