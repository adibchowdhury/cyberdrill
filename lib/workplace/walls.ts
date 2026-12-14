export type Opening = { center: number; width: number; kind: "door" | "window" | "double"; swing?: number };

export type WallSpec = {
  axis: "x" | "z";
  at: number;
  from: number;
  to: number;
  exterior: boolean;
  openings: Opening[];
};

export const WALLS: WallSpec[] = [
  { axis: "z", at: 0, from: 0, to: 34, exterior: true, openings: [{ center: 3.5, width: 4.4, kind: "window" }, { center: 10.4, width: 4.2, kind: "window" }, { center: 17.3, width: 4.6, kind: "window" }, { center: 23.65, width: 3.4, kind: "window" }, { center: 30.25, width: 5.2, kind: "window" }] },
  { axis: "z", at: 22, from: 0, to: 34, exterior: true, openings: [{ center: 3.15, width: 2.4, kind: "window" }, { center: 10, width: 3.6, kind: "window" }, { center: 17.5, width: 3.2, kind: "window" }] },
  { axis: "x", at: 0, from: 0, to: 22, exterior: true, openings: [{ center: 3.5, width: 3.6, kind: "window" }, { center: 11, width: 1.8, kind: "double", swing: 1 }, { center: 14.8, width: 2.4, kind: "window" }, { center: 19.2, width: 2.6, kind: "window" }] },
  { axis: "x", at: 34, from: 0, to: 22, exterior: true, openings: [{ center: 3.5, width: 4.4, kind: "window" }] },
  { axis: "z", at: 7, from: 0, to: 34, exterior: false, openings: [{ center: 3.5, width: 0.9, kind: "door", swing: 1 }, { center: 10.4, width: 0.9, kind: "door", swing: 1 }, { center: 17.3, width: 0.9, kind: "door", swing: 1 }, { center: 23.65, width: 0.9, kind: "door", swing: 1 }, { center: 30.25, width: 0.9, kind: "door", swing: 1 }] },
  { axis: "z", at: 9, from: 6.3, to: 21.2, exterior: false, openings: [{ center: 18.7, width: 0.9, kind: "door", swing: -1 }] },
  { axis: "z", at: 16.7, from: 6.3, to: 21.2, exterior: false, openings: [{ center: 11.25, width: 0.9, kind: "door", swing: 1 }] },
  { axis: "z", at: 18.2, from: 6.3, to: 21.2, exterior: false, openings: [{ center: 10.05, width: 0.9, kind: "door", swing: -1 }, { center: 17.5, width: 0.9, kind: "door", swing: -1 }] },
  { axis: "x", at: 7, from: 0, to: 7, exterior: false, openings: [] },
  { axis: "x", at: 13.8, from: 0, to: 7, exterior: false, openings: [] },
  { axis: "x", at: 20.8, from: 0, to: 7, exterior: false, openings: [] },
  { axis: "x", at: 26.5, from: 0, to: 7, exterior: false, openings: [] },
  { axis: "x", at: 6.3, from: 9, to: 16.7, exterior: false, openings: [] },
  { axis: "x", at: 16.2, from: 9, to: 16.7, exterior: false, openings: [] },
  { axis: "x", at: 21.2, from: 9, to: 22, exterior: false, openings: [{ center: 17.45, width: 0.9, kind: "door", swing: 1 }] },
  { axis: "x", at: 23.3, from: 16.7, to: 18.2, exterior: false, openings: [{ center: 17.45, width: 0.9, kind: "door", swing: 1 }] },
  { axis: "z", at: 16.7, from: 21.2, to: 23.3, exterior: false, openings: [] },
  { axis: "z", at: 18.2, from: 21.2, to: 23.3, exterior: false, openings: [] },
  { axis: "x", at: 6.3, from: 18.2, to: 22, exterior: false, openings: [] },
  { axis: "x", at: 13.8, from: 18.2, to: 22, exterior: false, openings: [] },
];
