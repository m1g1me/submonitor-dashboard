function createWidgetLayout(container, registry) {
  const mounted = new Map();

  return function setVisibleWidgets(ids) {
    const visible = [...new Set(ids)].filter(id => registry.has(id));
    for (const [id, widget] of mounted) {
      if (visible.includes(id)) continue;
      widget.dispose();
      widget.element.remove();
      mounted.delete(id);
    }

    visible.forEach((id, index) => {
      if (!mounted.has(id)) mounted.set(id, registry.get(id)());
      const { element } = mounted.get(id);
      const next = container.children[index] ?? null;
      if (element !== next) container.insertBefore(element, next);
    });
  };
}
