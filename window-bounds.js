const MIN_SIZE = { width: 660, height: 670 };
const DEFAULT_SIZE = { width: 860, height: 700 };

function isValid(bounds) {
  return bounds && ['x', 'y', 'width', 'height'].every(
    key => Number.isSafeInteger(bounds[key])
  ) && bounds.width > 0 && bounds.height > 0;
}

function fits(bounds, area) {
  return bounds.x >= area.x && bounds.y >= area.y &&
    bounds.x + bounds.width <= area.x + area.width &&
    bounds.y + bounds.height <= area.y + area.height;
}

function overlap(bounds, area) {
  const width = Math.min(bounds.x + bounds.width, area.x + area.width) -
    Math.max(bounds.x, area.x);
  const height = Math.min(bounds.y + bounds.height, area.y + area.height) -
    Math.max(bounds.y, area.y);
  return Math.max(0, width) * Math.max(0, height);
}

function restoreBounds(saved, workAreas, primary) {
  let area = primary;
  let largestOverlap = 0;
  if (isValid(saved)) {
    if (saved.width >= MIN_SIZE.width && saved.height >= MIN_SIZE.height &&
        workAreas.some(candidate => fits(saved, candidate))) return saved;
    for (const candidate of workAreas) {
      const intersection = overlap(saved, candidate);
      if (intersection > largestOverlap) {
        area = candidate;
        largestOverlap = intersection;
      }
    }
  }

  const size = isValid(saved) ? saved : DEFAULT_SIZE;
  const width = Math.min(area.width, Math.max(Math.min(MIN_SIZE.width, area.width), size.width));
  const height = Math.min(area.height, Math.max(Math.min(MIN_SIZE.height, area.height), size.height));
  const x = largestOverlap
    ? Math.max(area.x, Math.min(saved.x, area.x + area.width - width))
    : area.x + Math.floor((area.width - width) / 2);
  const y = largestOverlap
    ? Math.max(area.y, Math.min(saved.y, area.y + area.height - height))
    : area.y + Math.floor((area.height - height) / 2);
  return { x, y, width, height };
}

module.exports = { MIN_SIZE, restoreBounds };
