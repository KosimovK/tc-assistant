(function() {
  function getVisibleLabel(el) {
    // 1. aria-labelledby (Precedence over aria-label)
    if (el.getAttribute('aria-labelledby')) {
      const ids = el.getAttribute('aria-labelledby').split(' ');
      const labels = ids.map(id => {
        const labelEl = document.getElementById(id);
        return labelEl ? labelEl.innerText : '';
      }).filter(text => text);
      if (labels.length > 0) return labels.join(' ');
    }

    // 2. aria-label
    if (el.getAttribute('aria-label')) {
      return el.getAttribute('aria-label');
    }

    // 3. Associated <label> tag
    if (el.id) {
      const labelEl = document.querySelector(`label[for="${el.id}"]`);
      if (labelEl) return labelEl.innerText;
    }

    // 3b. Implicit label (wrapping)
    const parentLabel = el.closest('label');
    if (parentLabel) {
      // Just return the text content of the label.
      return parentLabel.innerText;
    }

    // 4. Placeholder (for inputs/textareas)
    if (el.getAttribute('placeholder')) {
      return el.getAttribute('placeholder');
    }

    // 5. innerText / textContent (for buttons/links)
    if (el.tagName === 'BUTTON' || el.tagName === 'A' || el.getAttribute('role') === 'button') {
      if (el.innerText && el.innerText.trim().length > 0) {
        return el.innerText;
      }
    }

    // Special case: Input type="submit" or "button" value attribute
    if (el.tagName === 'INPUT' && (el.type === 'submit' || el.type === 'button')) {
        if (el.value) return el.value;
    }

    // 6. Fallback: name or id
    return el.getAttribute('name') || el.id || '';
  }

  function isRequired(el, labelText) {
    if (el.hasAttribute('required')) return true;
    if (el.getAttribute('aria-required') === 'true') return true;
    if (labelText && labelText.includes('*')) return true;
    return false;
  }

  function getElementType(el) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'a') return 'Link';
    if (tag === 'button' || el.getAttribute('role') === 'button') return 'Button';
    if (tag === 'input') {
        const type = el.getAttribute('type') || 'text';
        if (type === 'submit' || type === 'button') return 'Button';
        // Capitalize input type
        return `Input [${type.charAt(0).toUpperCase() + type.slice(1)}]`;
    }
    if (tag === 'select') return 'Select';
    if (tag === 'textarea') return 'Textarea';
    return tag.charAt(0).toUpperCase() + tag.slice(1);
  }

  // Use a more specific selector to avoid grabbing everything if there are many interactive elements
  // But requirement says "Identify all interactive elements".
  const elements = document.querySelectorAll('button, input, select, textarea, a, [role="button"]');
  const scrapedData = [];

  elements.forEach(el => {
    // Basic visibility check: must have layout box
    if (el.offsetWidth <= 0 && el.offsetHeight <= 0) return;

    const label = getVisibleLabel(el);
    const labelText = label ? label.trim() : '';
    const required = isRequired(el, labelText);
    const type = getElementType(el);

    scrapedData.push({
      type: type,
      label: labelText || 'Unlabeled',
      required: required ? 'Yes' : 'No'
    });
  });

  return {
    title: document.title,
    url: window.location.href,
    elements: scrapedData
  };
})();
