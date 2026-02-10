(function() {
  function scanPageContext() {
    // 1. Helper: Identify nodes to skip (script, style, svg, noscript, iframe)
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

    // 2. Helper: Find Active Root (Modal or Body)
    function findActiveRoot() {
      // Prioritize dialogs and modals
      const candidates = document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"], .modal.show, .modal.active, .popup.show');
      for (const el of candidates) {
        if (isVisible(el)) return { root: el, isModal: true };
      }
      return { root: document.body, isModal: false };
    }

    // 3. Helper: Get Coordinates
    function getCoordinates(el) {
        const rect = el.getBoundingClientRect();
        return {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height)
        };
    }

    // 4. Recursive Traversal
    function traverseUI(node) {
        if (!node || node.nodeType !== Node.ELEMENT_NODE) return null;
        if (ignoredTags.includes(node.tagName)) return null;
        if (!isVisible(node)) return null;

        const tag = node.tagName.toLowerCase();
        const role = node.getAttribute('role');

        // Check Interactivity
        const isInteractive = ['button', 'input', 'select', 'textarea', 'a'].includes(tag) ||
                              role === 'button' || role === 'link' ||
                              node.isContentEditable;

        // Recursively process children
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
                // If selected index is valid, use it. Otherwise empty.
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

            // State
            if (node.disabled || node.getAttribute('aria-disabled') === 'true') nodeData.state.disabled = true;
            if (node.required || node.getAttribute('aria-required') === 'true') nodeData.state.required = true;
            if (node.checked || node.getAttribute('aria-checked') === 'true') nodeData.state.checked = true;
            if (Object.keys(nodeData.state).length === 0) delete nodeData.state;

            // Add children if present
            if (children.length > 0) nodeData.children = children;

            return nodeData;
        } else {
            // Container logic
            // Only return container if it has relevant children
            if (children.length > 0) {
                return {
                    tag: tag,
                    role: role || 'container',
                    id: node.id || undefined,
                    coordinates: getCoordinates(node),
                    children: children
                };
            }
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
  }

  return scanPageContext();
})();
