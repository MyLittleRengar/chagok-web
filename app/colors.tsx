// 파스텔 48색 (계열별로 6개씩)
export const PASTEL: string[] = [
    // 핑크·레드
    "#FFB3BA", "#FFADAD", "#FFC8DD", "#F9C0D0", "#F6A6B2", "#FFD1DC",
    // 오렌지·피치
    "#FFD6A5", "#FFCBA4", "#FFC09F", "#FFDAB9", "#F8C8A8", "#FFE0B2",
    // 옐로
    "#FFFFB5", "#FFF1A8", "#FFEE93", "#FDE68A", "#FCE9A8", "#F7E6A1",
    // 그린
    "#CAFFBF", "#B9FBC0", "#C7F0BD", "#A8E6CF", "#B5EAD7", "#D4F0B0",
    // 민트·시안
    "#9BF6FF", "#A0E7E5", "#99E2D0", "#C4F1F9", "#A5E1E0", "#BDECF2",
    // 블루
    "#A0C4FF", "#BDE0FE", "#A2D2FF", "#B5D0FF", "#C3D9F5", "#AEC6F4",
    // 퍼플·라벤더
    "#BDB2FF", "#CDB4DB", "#D0C4F7", "#E0BBE4", "#D7BDE2", "#C9B6E4",
    // 뉴트럴
    "#E5E5E5", "#D6CCC2", "#E8DDD0", "#CBD5E1", "#D9D9E8", "#C9CFC2",
  ];
  
  // 선명한 색 (기본 카테고리에 쓰이던 색)
  export const VIVID: string[] = [
    "#f97316", "#a16207", "#22c55e", "#3b82f6", "#ec4899",
    "#14b8a6", "#ef4444", "#8b5cf6", "#6366f1", "#9ca3af",
  ];
  
  // "#abc", "abcdef", "#ABCDEF" 등을 "#aabbcc" 형태로 통일. 올바르지 않으면 null
  export function normalizeHex(input: string): string | null {
    let s = input.trim();
    if (!s.startsWith("#")) s = `#${s}`;
    if (/^#[0-9a-fA-F]{3}$/.test(s)) s = `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : null;
  }
  
  function luminance(hex: string): number {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }
  
  // 밝은 색 위에서는 어두운 체크 표시를 씀
  export function isLight(color: string): boolean {
    const hex = normalizeHex(color);
    return hex ? luminance(hex) > 0.6 : false;
  }
  
  // 아이콘 배경: 파스텔처럼 밝은 색은 그대로, 진한 색은 연하게
  export function badgeBg(color: string): string {
    const hex = normalizeHex(color);
    if (!hex) return "#9ca3af26";
    return luminance(hex) > 0.72 ? hex : `${hex}26`;
  }