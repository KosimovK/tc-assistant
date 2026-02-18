document.addEventListener('DOMContentLoaded', () => {
  const generateBtn = document.getElementById('generate-btn');
  const successMsg = document.getElementById('success-msg');

  // Helper to flatten the tree into a structured string for the prompt
  function flattenTreeToString(node, depth = 0) {
    if (!node) return '';

    const indent = '  '.repeat(depth);
    let line = `${indent}- [${node.role || node.tag}]`;

    if (node.text) {
      line += ` "${node.text}"`;
    }

    if (node.coordinates) {
      line += ` (x:${node.coordinates.x}, y:${node.coordinates.y})`;
    }

    if (node.state) {
      if (node.state.required) line += ' (Required)';
      if (node.state.disabled) line += ' (Disabled)';
      if (node.state.checked) line += ' (Checked)';
    }

    let output = line + '\n';

    if (node.children && node.children.length > 0) {
      for (const child of node.children) {
        output += flattenTreeToString(child, depth + 1);
      }
    }

    return output;
  }

  function showStatus(message, isError = false) {
    successMsg.textContent = message;
    successMsg.classList.remove('hidden');

    if (isError) {
      successMsg.classList.add('error-message');
      successMsg.classList.remove('success-message');
    } else {
      successMsg.classList.add('success-message');
      successMsg.classList.remove('error-message');

      // Optional: Hide after 3 seconds to keep UI clean
      setTimeout(() => {
        successMsg.classList.add('hidden');
      }, 3000);
    }
  }

  /**
   * Data extraction function to be executed in the content script context.
   * Returns structured UI tree or an error object.
   */
  function extractData() {
    try {
      const ignoredTags = ['SCRIPT', 'STYLE', 'SVG', 'NOSCRIPT', 'IFRAME'];

      function isVisible(el) {
        if (el.offsetParent === null) return false;
        if (el.getAttribute('aria-hidden') === 'true') return false;
        let parent = el.parentElement;
        while (parent) {
          if (ignoredTags.includes(parent.tagName)) return false;
          parent = parent.parentElement;
        }
        return true;
      }

      function findActiveRoot() {
        const candidates = document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"], .modal.show, .modal.active, .popup.show');
        for (const el of candidates) {
          if (isVisible(el)) return { root: el, isModal: true };
        }
        return { root: document.body, isModal: false };
      }

      function getCoordinates(el) {
        const rect = el.getBoundingClientRect();
        return {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height)
        };
      }

      function traverseUI(node) {
        if (!node || node.nodeType !== Node.ELEMENT_NODE) return null;
        if (ignoredTags.includes(node.tagName)) return null;
        if (!isVisible(node)) return null;

        const tag = node.tagName.toLowerCase();
        const role = node.getAttribute('role');

        const isInteractive = ['button', 'input', 'select', 'textarea', 'a'].includes(tag) ||
                              role === 'button' || role === 'link' ||
                              node.isContentEditable;

        const children = [];
        for (const child of node.children) {
          const result = traverseUI(child);
          if (result) children.push(result);
        }

        if (isInteractive) {
          let text = '';
          if (tag === 'input') {
            text = node.value || node.getAttribute('placeholder') || '';
          } else if (tag === 'select' && node.options.length > 0) {
            text = node.options[node.selectedIndex] ? node.options[node.selectedIndex].text : '';
          } else {
            text = node.innerText || node.getAttribute('aria-label') || '';
          }

          const nodeData = {
            tag: tag,
            role: role || tag,
            text: text ? text.trim().substring(0, 100) : '',
            id: node.id || undefined,
            state: {},
            coordinates: getCoordinates(node)
          };

          if (node.disabled || node.getAttribute('aria-disabled') === 'true') nodeData.state.disabled = true;
          if (node.required || node.getAttribute('aria-required') === 'true') nodeData.state.required = true;
          if (node.checked || node.getAttribute('aria-checked') === 'true') nodeData.state.checked = true;
          if (Object.keys(nodeData.state).length === 0) delete nodeData.state;

          if (children.length > 0) nodeData.children = children;

          return nodeData;
        } else if (children.length > 0) {
          return {
            tag: tag,
            role: role || 'container',
            id: node.id || undefined,
            coordinates: getCoordinates(node),
            children: children
          };
        }
        return null;
      }

      const { root, isModal } = findActiveRoot();
      const tree = traverseUI(root);

      return {
        pageTitle: document.title,
        isModal: isModal,
        tree: tree
      };
    } catch (err) {
      return { error: err.message };
    }
  }

  generateBtn.addEventListener('click', async () => {
    // 1. Get active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) {
      console.error('No active tab found');
      showStatus('Error: No active tab found', true);
      return;
    }

    try {
      // 2. Inject script using func for reliable data return
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: extractData
      });

      // 3. Process result
      const data = results?.[0]?.result;

      if (data) {
        if (data.error) {
          showStatus("Error: " + data.error, true);
          return;
        }

        const treeString = flattenTreeToString(data.tree);

        // 4. Construct Final Prompt
        const finalPrompt = `
Act as a Senior QA Specialist.
CONTEXT:
- Page Focus: ${data.isModal ? "Active Modal Window" : "Full Page"}
- UI Structure (Indented Tree with Coordinates):
${treeString}

TASK:
Design a Test Suite based on the UI Tree.
1. **Grouping:** Use the tree structure/coordinates to see which inputs belong together.
2. **Logic:** Apply BVA (Boundary Value Analysis) and Negative Testing.

OUTPUT FORMAT (STRICT CSV):
Produce a CSV block compatible with Azure DevOps Bulk Import.
- **Columns:** ID, Work Item Type, Title, Test Step, Step Action, Step Expected, Area Path, Iteration Path, Assigned To, State, Priority
- **Row Structure:**
  - **Row 1 (Header):** Metadata only. \`Test Step\`, \`Step Action\`, \`Step Expected\` columns must be EMPTY.
  - **Row 2+ (Steps):** Step data only. \`Title\`, \`Area\`, \`Iteration\`, \`Assignee\` columns must be EMPTY.
  - **Step Numbering:** The \`Test Step\` column must contain the step number (1, 2, 3...) for step rows.

HARDCODED VALUES (Must be used exactly):
- **ID:** (Leave Empty)
- **Work Item Type:** "Test Case"
- **Title:** "[Angular] - Maintenance - Work Rules - Work Rules - ${data.pageTitle} - [Test Name]"
- **Area Path:** "Harmony SaaS\\\\eHarmony New\\\\AngularMigration\\\\Maintenance"
- **Iteration Path:** "Harmony SaaS\\\\QA\\\\Future"
- **Assigned To:** "Kamoliddin Kosimov <SYNEL\\\\kamoliddink>"
- **State:** "Design"
- **Priority:** "2"

EXAMPLE CSV (Follow this alignment exactly):
ID,Work Item Type,Title,Test Step,Step Action,Step Expected,Area Path,Iteration Path,Assigned To,State,Priority
,Test Case,"[Angular]... - Verify Login",,,,"Harmony SaaS...","Harmony SaaS...","Kamoliddin...","Design","2"
,,,1,"Enter Username","Field accepts text",,,,,
,,,2,"Click Login","Redirects to home",,,,,
`;

        // 5. Copy to clipboard
        await navigator.clipboard.writeText(finalPrompt.trim());

        // 6. Show success
        showStatus("Success! Copied to clipboard");
      } else {
        console.error('Script injection failed or returned no data');
        showStatus("Error: Could not extract data", true);
      }
    } catch (err) {
      console.error('Error executing script:', err);
      showStatus("Error: " + err.message, true);
    }
  });
});
