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
    const header = `Act as a Senior QA. Write test cases for this screen:\nPage: ${data.title}\nURL: ${data.url}\nElements found:\n\n`;

    const elementsList = data.elements.map(el => {
      // Format: - [Type] "Label" (Required: Yes/No)
      return `- [${el.type}] "${el.label}" (Required: ${el.required})`;
    }).join('\n');

    return header + elementsList;
  }
});
