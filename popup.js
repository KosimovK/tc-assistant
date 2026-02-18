document.addEventListener('DOMContentLoaded', () => {
  const generateBtn = document.getElementById('generate-btn');
  const successMsg = document.getElementById('success-msg');

  function generateContextPrompt(data) {
    // 1. Inputs: Deduplicate
    const uniqueInputs = [];
    const inputSet = new Set();
    data.inputs.forEach(input => {
      const key = `${input.id}|${input.label}|${input.type}`;
      if (!inputSet.has(key)) {
        inputSet.add(key);
        uniqueInputs.push(input);
      }
    });

    const inputsText = uniqueInputs.map(i => {
      let state = i.required ? 'Required' : 'Optional';
      if (i.disabled) state += ', Disabled';
      return `- [${i.id || i.label || 'No Label'}] Type: ${i.type} | State: ${state} | Value: ${i.value}`;
    }).join('\n') || 'None';

    // 2. Actions
    const actionsText = data.actions.map(a =>
      `- [${a.text}] Type: ${a.type} | State: ${a.disabled ? 'Disabled' : 'Enabled'} | Hints: ${a.hint || 'None'}`
    ).join('\n') || 'None';

    // 3. Tables
    const tablesText = data.tables.map(t =>
      `- [Headers]: ${t.headers.join(', ')} | Rows: ${t.rowCount}`
    ).join('\n') || 'None';

    // 4. Messages
    const messagesText = data.messages.map(m => `- ${m}`).join('\n') || 'None';

    // 5. Dependencies Summary
    const dependencyHints = data.actions.filter(a => a.hint).map(a => `- ${a.text}: ${a.hint}`).join('\n') || 'None detected';

    return `
SCREEN_ID: ${data.screenId}
SCREEN_LEVEL: ${data.isModal ? "Modal/Overlay" : "Primary Page"}

PARENT_SCREEN: ${data.isModal ? "Background Page (Title N/A)" : "N/A"}
ACTIVE_LAYER: ${data.isModal ? data.modalTitle || "Modal Dialog" : "Main Body"}

INPUT_FIELDS:
${inputsText}

ACTIONS:
${actionsText}

TABLES:
${tablesText}

VISIBLE_MESSAGES:
${messagesText}

DEPENDENCIES:
${dependencyHints}

KNOWN_LIMITATIONS:
- Scraped active layer only. Background elements ignored.
`.trim();
  }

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
        const promptText = generateContextPrompt(data);

        // 4. Copy to clipboard
        await navigator.clipboard.writeText(promptText);

        // 5. Show success
        successMsg.textContent = "Success! Copied to clipboard";
        successMsg.classList.remove('hidden');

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
