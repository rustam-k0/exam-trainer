const paths = {
  chevron: 'm6 9 6 6 6-6',
  exit: 'M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5m-1-9h12m-5-5 5 5-5 5',
  test: 'M6 7h6M6 12h6M6 17h6M15 7l1 1 2-2M15 12l1 1 2-2M15 17l1 1 2-2M4 3h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z',
  help: 'M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3h.01M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z',
  history: 'M3 4v5h5m-5 0a9.3 9.3 0 1 1 .8 8M12 7v5l3 2',
  play: 'M6 4Q6 2 8 3l13 8q1.5 1 0 2L8 21q-2 1-2-1Z',
  shield: 'M12 2c3 2 6 3 8 3v6q0 7-8 11-8-4-8-11V5c2 0 5-1 8-3ZM8.5 12l2.5 2.5 5-5',
  upload: 'M12 16V3M7 8l5-5 5 5M3 14v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M8 12h8m-8 4h6',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  close: 'M6 6l12 12M18 6 6 18',
  next: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6',
  flag: 'M5 22V4c6-5 8 4 15-1v11c-7 5-9-4-15 1',
  clock: 'M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z',
  panel: 'M4 3h16q2 0 2 2v14q0 2-2 2H4q-2 0-2-2V5q0-2 2-2Zm11 0v18',
  check: 'm4 12 5 5 11-11',
  download: 'M12 3v12m-5-5 5 5 5-5M3 16v3q0 2 2 2h14q2 0 2-2v-3',
}

export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={name === 'play' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

export function StudyIllustration() {
  return (
    <svg className="art" viewBox="0 0 440 300" fill="none" aria-hidden="true">
      <path fill="#c6eee4" d="M56 185C28 116 102 73 180 72c93-2 135-84 201-10 60 68-6 182-90 194-99 14-206 2-235-71Z"/>
      <path stroke="#439f93" strokeWidth="1.7" strokeDasharray="5 6" d="M108 221C12 209 1 111 58 124s-9 68-6-2c2-42 61-61 106-54m91 185c119 70 194-100 139-95-42 4 14 66 40-28"/>
      <ellipse cx="225" cy="266" rx="151" ry="9" fill="#b9e5d9"/>
      <g stroke="#183640" strokeLinejoin="round" strokeLinecap="round" strokeWidth="3">
        <g transform="rotate(-9 201 147)">
          <rect x="123" y="46" width="172" height="210" rx="14" fill="#193e48"/>
          <rect x="118" y="41" width="172" height="210" rx="14" fill="#25b6a2"/>
          <rect x="131" y="54" width="146" height="184" rx="6" fill="white" strokeWidth="2"/>
          <path d="M162 66V47q0-8 8-8h16a18 18 0 0 1 36 0h16q8 0 8 8v19Z" fill="#ffb15e"/>
          <circle cx="204" cy="39" r="5" fill="#fff" strokeWidth="2.4"/>
          <path d="M178 57h52" strokeWidth="2"/>
          {[87,132,177].map((y,i) => (
            <g key={y} transform={`translate(149 ${y})`}>
              <rect width="24" height="24" rx="5" fill={i === 2 ? '#fff' : '#c4f4e4'} strokeWidth="2"/>
              {i < 2 && <path d="m6 11 6 6L28-3" stroke="#00977e" strokeWidth="4.5"/>}
              <path d={`M40 6h${i===1 ? 49 : 68}`} strokeWidth="5"/>
              <path d="M40 18h39" stroke="#a9bfbe" strokeWidth="4"/>
            </g>
          ))}
        </g>
        <g transform="rotate(12 323 104)">
          <circle cx="327" cy="108" r="52" fill="#193e48"/>
          <circle cx="323" cy="104" r="52" fill="#ffb15e"/>
          <circle cx="323" cy="104" r="43" fill="#fffef8" strokeWidth="2"/>
          <path d="M323 68v4m0 64v4m36-36h-4m-64 0h-4M323 80v24l18 9" />
          <circle cx="323" cy="104" r="4" fill="#183640"/>
        </g>
        <g transform="rotate(41 304 205)">
          <path d="M292 155q0-8 8-8h8q8 0 8 8v104l-12 30-12-30Z" fill="#fff1d2"/>
          <path d="M292 164h24v95l-6-4-6 4-6-4-6 4Z" fill="#ffac46"/>
          <path d="M292 164v-9q0-8 8-8h8q8 0 8 8v9Z" fill="#ff8167"/>
          <path d="M292 164h24v10h-24Z" fill="#d5efea"/>
          <path d="M301 180v67" stroke="#fff1c5" strokeWidth="4"/>
          <path d="M300 279h8l-4 10Z" fill="#183640"/>
        </g>
        <path d="M123 260c-22-10-47-21-60-52 28 1 47 19 60 52Z" fill="#1eab98"/>
        <path d="M123 260c-25-37-23-61-16-75 21 21 25 48 16 75Z" fill="#7ad7bb"/>
        <path d="M123 260c-31-1-51-4-67-18 25-7 52 3 67 18Z" fill="#87dfc6"/>
        <path d="M86 46q0 17 16 18-16 1-16 18-1-17-16-18 15-1 16-18ZM365 203q1 14 14 15-13 1-14 15-1-14-14-15 13-1 14-15Z" fill="#ffbc59" strokeWidth="2"/>
        <path d="m376 54 11-10m-3 23 14-3M55 175l-10 3m17 6-5 7" stroke="#138777" strokeWidth="4"/>
      </g>
    </svg>
  )
}
