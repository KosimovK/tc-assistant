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

    function getLabel(el) {
      // 1. aria-labelledby
      if (el.hasAttribute('aria-labelledby')) {
        const ids = el.getAttribute('aria-labelledby').split(' ');
        const labels = ids.map(id => {
          const labelEl = document.getElementById(id);
          return labelEl ? labelEl.innerText.trim() : '';
        }).filter(text => text);
        if (labels.length > 0) return labels.join(' ').trim();
      }

      // 2. aria-label
      if (el.hasAttribute('aria-label')) return el.getAttribute('aria-label').trim();

      // 3. Associated <label> tag
      if (el.id) {
        const labelEl = document.querySelector(`label[for="${el.id}"]`);
        if (labelEl) return labelEl.innerText.trim();
      }
      const parentLabel = el.closest('label');
      if (parentLabel) return parentLabel.innerText.trim();

      // 4. Placeholder
      if (el.getAttribute('placeholder')) return el.getAttribute('placeholder').trim();

      return '';
    }

    const interactiveElements = [];
    // Target: button, a, input, select, textarea, role="button", role="link"
    const elements = document.querySelectorAll('button, a, input, select, textarea, [role="button"], [role="link"]');

    elements.forEach(el => {
      if (!isVisible(el)) return;

      const tag = el.tagName.toLowerCase();
      const role = el.getAttribute('role');

      let type = tag;
      // Standardize types
      if (tag === 'a' || role === 'link') type = 'link';
      if (tag === 'button' || role === 'button') type = 'button';

      let data = {
        type: type,
        id: el.id || undefined,
        name: el.getAttribute('name') || undefined,
        required: (el.hasAttribute('required') || el.getAttribute('aria-required') === 'true') || undefined
      };

      if (tag === 'input') {
        data.inputType = el.getAttribute('type') || 'text';
        data.placeholder = el.getAttribute('placeholder') || undefined;
        data.value = el.value || undefined;
        data.label = getLabel(el) || undefined;
      } else if (tag === 'select') {
        data.label = getLabel(el) || undefined;
        data.options = Array.from(el.options).map(opt => opt.innerText.trim());
      } else if (tag === 'textarea') {
        data.label = getLabel(el) || undefined;
        data.value = el.value || undefined;
      } else if (type === 'button' || type === 'link') {
        data.text = el.innerText.trim() || el.getAttribute('aria-label') || '';
        if (tag === 'a') data.href = el.getAttribute('href') || undefined;
      }

      // Clean undefined
      Object.keys(data).forEach(key => data[key] === undefined && delete data[key]);

      interactiveElements.push(data);
    });

    return {
      pageTitle: document.title,
      url: window.location.href,
      interactiveElements: interactiveElements
    };
  }

  // Execute and wrap in template
  const cleanContext = scanPageContext();
  const jsonString = JSON.stringify(cleanContext, null, 2);

  return `Here is the Clean JSON context of the page:\n\n${jsonString}`;
})();
