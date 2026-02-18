// Semantic UI Extractor (Phase 1)
class UIExtractor {
  constructor() {
    this.root = null;
    this.isModal = false;
    this.modalTitle = '';
    this.data = {
      screenId: '',
      isModal: false,
      inputs: [],
      actions: [],
      tables: [],
      messages: []
    };
  }

  // Helper: Visibility Check
  isVisible(el) {
    if (!el.offsetParent) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    return true;
  }

  // 1. Find Active Root (Modal or Body)
  findActiveRoot() {
    const ignoredTags = ['SCRIPT', 'STYLE', 'SVG', 'NOSCRIPT', 'IFRAME'];

    // Check for open dialogs
    const dialog = document.querySelector('dialog[open]');
    if (dialog && this.isVisible(dialog)) {
      this.root = dialog;
      this.isModal = true;
      // Try to find a heading inside the dialog
      const heading = dialog.querySelector('h1, h2, h3, .modal-title, .dialog-title');
      this.modalTitle = heading ? heading.innerText.trim() : (dialog.getAttribute('aria-label') || 'Modal Dialog');
      return;
    }

    // Check for role="dialog" or aria-modal="true"
    const roleDialog = document.querySelector('[role="dialog"]:not([aria-hidden="true"]), [aria-modal="true"]');
    if (roleDialog && this.isVisible(roleDialog)) {
      this.root = roleDialog;
      this.isModal = true;
      const heading = roleDialog.querySelector('h1, h2, h3, .modal-title, .dialog-title');
      this.modalTitle = heading ? heading.innerText.trim() : (roleDialog.getAttribute('aria-label') || 'Modal Dialog');
      return;
    }

    // Check for high z-index overlays (simplified heuristic)
    // Looking for fixed/absolute elements covering a significant portion of screen with high z-index
    // This can be computationally expensive, so limit candidates.
    const candidates = document.querySelectorAll('div, section, aside, main');
    let bestOverlay = null;
    let maxZ = 100;

    candidates.forEach(el => {
      if (!this.isVisible(el)) return;
      const style = window.getComputedStyle(el);
      const zIndex = parseInt(style.zIndex, 10);
      if ((style.position === 'fixed' || style.position === 'absolute') &&
          !isNaN(zIndex) && zIndex > maxZ) {
          maxZ = zIndex;
          bestOverlay = el;
      }
    });

    if (bestOverlay) {
      this.root = bestOverlay;
      this.isModal = true;
      const heading = bestOverlay.querySelector('h1, h2, h3');
      this.modalTitle = heading ? heading.innerText.trim() : 'Overlay';
      return;
    }

    this.root = document.body;
    this.isModal = false;
  }

  // Helper: Get Label
  getLabel(el) {
    // 1. Explicit <label for="id">
    if (el.id) {
      try {
        const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (label) return label.innerText.trim();
      } catch (e) {}
    }
    // 2. aria-label
    if (el.getAttribute('aria-label')) return el.getAttribute('aria-label').trim();
    // 3. aria-labelledby
    if (el.getAttribute('aria-labelledby')) {
      const ids = el.getAttribute('aria-labelledby').split(' ');
      const texts = ids.map(id => document.getElementById(id)?.innerText.trim()).filter(t => t);
      if (texts.length) return texts.join(' ');
    }
    // 4. Parent <label>
    const parentLabel = el.closest('label');
    if (parentLabel) {
        return parentLabel.innerText.trim();
    }
    return '';
  }

  // 2. Scan Root
  scanRoot() {
    this.findActiveRoot();

    // Determine Screen ID
    if (this.isModal) {
      this.data.screenId = this.modalTitle || 'Modal Dialog';
    } else {
      const h1 = document.querySelector('h1');
      this.data.screenId = h1 ? h1.innerText.trim() : document.title;
    }
    this.data.isModal = this.isModal;

    const traverse = (node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;

      // Skip logic
      const tag = node.tagName.toUpperCase();
      if (['SCRIPT', 'STYLE', 'SVG', 'NOSCRIPT', 'IFRAME'].includes(tag)) return;
      if (!this.isVisible(node)) return;

      const lowerTag = tag.toLowerCase();
      const role = node.getAttribute('role');

      // Inputs
      if (['input', 'textarea', 'select'].includes(lowerTag)) {
        const type = node.getAttribute('type') || (lowerTag === 'textarea' ? 'textarea' : 'select');
        // Skip hidden inputs and submit/button/image types
        if (type !== 'hidden' && type !== 'submit' && type !== 'button' && type !== 'image') {
          let inferredType = type;
          // Heuristic for dates
          if (type === 'text' && /^\d{4}-\d{2}-\d{2}$/.test(node.value)) inferredType = 'date';

          this.data.inputs.push({
            id: node.id || '',
            label: this.getLabel(node) || node.getAttribute('placeholder') || '',
            type: inferredType,
            value: (type !== 'password') ? node.value : '********',
            placeholder: node.getAttribute('placeholder') || '',
            disabled: node.disabled,
            required: node.required,
            node: node // Store reference for heuristics
          });
        }
      }

      // Actions
      if (lowerTag === 'button' || lowerTag === 'a' || (lowerTag === 'input' && ['submit', 'button', 'reset'].includes(node.type)) || role === 'button' || role === 'link') {
        let text = node.innerText || node.value || node.getAttribute('aria-label') || '';
        if (lowerTag === 'input' && node.type === 'image') text = node.alt || 'Image Button';

        // Skip empty actions unless relevant
        if (text.trim()) {
           this.data.actions.push({
             text: text.trim(),
             type: (lowerTag === 'a' || role === 'link') ? 'link' : 'button',
             disabled: node.disabled || node.getAttribute('aria-disabled') === 'true',
             node: node
           });
        }
      }

      // Tables (Do not recurse into rows)
      if (lowerTag === 'table') {
        const headers = Array.from(node.querySelectorAll('th')).map(th => th.innerText.trim());
        const rows = node.querySelectorAll('tr');
        const rowCount = rows.length;

        // Abstract content
        this.data.tables.push({
          headers: headers,
          rowCount: rowCount
        });
        return; // Stop recursion for table
      }

      // Messages (Heuristic based on class/role)
      // Check classes for "error", "validation", "alert"
      const className = node.className;
      if (typeof className === 'string' && (className.includes('error') || className.includes('validation') || className.includes('alert') || role === 'alert')) {
          const msgText = node.innerText.trim();
          if (msgText) {
              this.data.messages.push(msgText);
          }
      }

      // Recurse
      for (const child of node.children) {
        traverse(child);
      }
    };

    traverse(this.root);

    // 3. Dependency Heuristics
    // Check if disabled actions have empty required inputs in same container
    this.data.actions.forEach(action => {
      if (action.disabled) {
        const container = action.node.closest('form') || this.root;

        const relatedInputs = this.data.inputs.filter(input => {
          return container.contains(input.node);
        });

        const emptyRequired = relatedInputs.filter(input => input.required && !input.value);

        if (emptyRequired.length > 0) {
          const names = emptyRequired.map(i => i.label || i.id || i.placeholder || 'Unknown Field').join(', ');
          action.hint = `Likely disabled due to empty required fields: ${names}`;
        }
      }
      // Remove node reference
      delete action.node;
    });

    // Clean up input node references
    this.data.inputs.forEach(input => delete input.node);

    return this.data;
  }
}

// Instantiate and Run
const extractor = new UIExtractor();
return extractor.scanRoot();
