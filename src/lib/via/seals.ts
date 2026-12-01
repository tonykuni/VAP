/** Subsystem seals. Artwork already includes the stamp edge; do not frame it. */

export const SUBSYSTEMS = [
  { id: "vap", name: "觀", code: "VAP", src: "/seals/vap.png" },
  { id: "vdf", name: "庫", code: "VDF", src: "/seals/vdf.png" },
  { id: "vqg", name: "綱", code: "VQG", src: "/seals/vqg.png" },
  { id: "yuan", name: "源", code: "源", src: "/seals/yuan.png" },
  { id: "fu", name: "輔", code: "輔", src: "/seals/fu.png" },
  { id: "jian", name: "鑑", code: "鑑", src: "/seals/jian.png" },
] as const;

/** Title seals. Stored only. Do not render until asked. */
export const STORED_TITLE_SEALS = [
  { name: "弊", src: "/seals/bi.png" },
  { name: "省", src: "/seals/sheng.png" },
  { name: "得", src: "/seals/de.png" },
  { name: "失", src: "/seals/shi.png" },
  { name: "思", src: "/seals/si.png" },
  { name: "利", src: "/seals/profit.png" },
  { name: "論", src: "/seals/lun.png" },
] as const;

