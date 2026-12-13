/** pointer position in a canvas's logical drawing units */
export const pointerIn = (cv: HTMLCanvasElement, e: { clientX: number; clientY: number }, w: number, h: number) => {
  const r = cv.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
};
