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

        // 4. Construct Final Prompt
        // NOTE: data.elements is now replaced by data.tree
        // The prompt template expected "Interactive UI Elements (JSON):"
        // We will output the tree JSON instead.

        const finalPrompt = `
Act as a Senior QA Specialist.
I have attached a screenshot (if applicable) and the DOM structure of the current active screen.

CONTEXT:
- Page Title: ${data.pageTitle}
- Focus Mode: ${data.isModal ? "Active Modal Window (Ignore background)" : "Full Page"}
- Interactive UI Elements (JSON Tree):
${JSON.stringify(data.tree, null, 2)}

TASK:
Analyze the UI data above to design a comprehensive Test Suite.
1. **Layout Analysis:** Use the 'coordinates' in the JSON to understand which fields are grouped together (e.g., specific inputs inside a specific section).
2. **Modal Logic:** If 'Focus Mode' is 'Active Modal', ONLY write tests for the elements inside that modal.
3. **Test Design:**
   - Apply **Boundary Value Analysis** to numeric inputs (Min-1, Min, Max, Max+1).
   - Apply **Negative Testing** to required fields (Empty state, Invalid format).
   - Apply **Workflow Testing** (e.g. "Select Item" -> "Click Save").

OUTPUT FORMAT (STRICT ADO CSV):
You must output a single CSV code block. Do not include conversational text.
- **Columns:** ID, Work Item Type, Title, Test Step, Step Action, Step Expected, Area Path, Iteration Path, Assigned To, State, Priority
- **Header Row:** Must be the first row.
- **Data Rows:** Use the specific multi-row format for each Test Case.
  - **Row 1 (Case Header):** Contains Title, Area Path, Assigned To, State, Priority. **Step columns must be EMPTY.**
  - **Row 2+ (Steps):** Contains Step Action, Step Expected. **Header columns must be EMPTY.**

HARDCODED VALUES (YOU MUST USE THESE):
- **ID:** (Leave completely blank)
- **Work Item Type:** "Test Case"
- **Title Format:** "[Angular] - Maintenance - Work Rules - Work Rules - ${data.pageTitle} - [Test Name]"
- **Area Path:** "Harmony SaaS\\eHarmony New\\AngularMigration\\Maintenance"
- **Iteration Path:** "Harmony SaaS\\QA\\Future"
- **Assigned To:** "Kamoliddin Kosimov <SYNEL\\kamoliddink>"
- **Priority:** "2"
- **State:** "Design"

EXAMPLE ROW DATA (Follow this pattern exactly):
ID,Work Item Type,Title,Test Step,Step Action,Step Expected,Area Path,Iteration Path,Assigned To,State,Priority
,Test Case,"[Angular]... - Verify Save",,,"Harmony SaaS...","Harmony SaaS...","Kamoliddin...","Design","2"
,,,,"Click Save","Data is saved",,,,,
`;

        // 5. Copy to clipboard
        await navigator.clipboard.writeText(finalPrompt.trim());

        // 6. Show success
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
});
