import type { SVGProps } from 'react'
const base = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'square' as const, 'aria-hidden': true }
export const IconHeart = ({ on, ...p }: SVGProps<SVGSVGElement> & { on?: boolean }) => (
  <svg {...base} {...p} fill={on ? 'currentColor' : 'none'}><path d="M12 20.5S3.5 15 3.5 9.2A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.6C20.5 15 12 20.5 12 20.5Z" /></svg>
)
export const IconPlus = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M12 4v16M4 12h16" /></svg>)
export const IconCheck = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="m4 12.5 5 5L20 6.5" /></svg>)
export const IconArrow = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M4 12h16M14 6l6 6-6 6" /></svg>)
export const IconArrowLeft = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M20 12H4M10 6l-6 6 6 6" /></svg>)
export const IconClose = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M5 5l14 14M19 5 5 19" /></svg>)
export const IconPrint = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M7 9V3.5h10V9M7 17H4.5v-8h15v8H17M7 14h10v6.5H7z" /></svg>)
export const IconShare = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12v8.5h14V12" /></svg>)
export const IconCopy = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4" /></svg>)
export const IconEdit = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5 17.5 10" /></svg>)
export const IconTrash = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M4.5 6.5h15M9 6.5V4h6v2.5M6.5 6.5l1 14h9l1-14M10 10.5v6M14 10.5v6" /></svg>)
export const IconUp = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M12 19V5M6 11l6-6 6 6" /></svg>)
export const IconDown = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M12 5v14M6 13l6 6 6-6" /></svg>)
export const IconSearch = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>)
export const IconFlame = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3.2 2-4.2.2 1.4.8 2 1.6 2.2C10 8.5 10.6 5.5 12 3Z" /></svg>)
export const IconTimer = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><circle cx="12" cy="13.5" r="7.5" /><path d="M12 9.5v4.5l3 1.5M9.5 3h5" /></svg>)
export const IconSpark = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><path d="M12 3v18M3 12h18M6 6l12 12M18 6 6 18" strokeWidth={1} /></svg>)
export const IconMic = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><rect x="9" y="3" width="6" height="11" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></svg>)
export const IconImage = (p: SVGProps<SVGSVGElement>) => (<svg {...base} {...p}><rect x="3.5" y="4.5" width="17" height="15" /><path d="m3.5 16 5-5 4 4 3-3 5 5M9 9.5h.01" /></svg>)
