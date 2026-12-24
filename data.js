// Team SVG Logos, IPL 2025-2027 Rosters, & Player Stats
// Prices stored in Lakhs INR (e.g. 200 = ₹2.00 Cr, 2800 = ₹28.00 Cr)

const IPL_TEAMS = [
  { code: 'CSK',  name: 'Chennai Super Kings',         short: 'Chennai',   primary: '#F9CD05', dark: '#A67C00', secondary: '#1C3F94', text: '#111827', mascot: 'LION' },
  { code: 'MI',   name: 'Mumbai Indians',              short: 'Mumbai',    primary: '#0066CC', dark: '#003266', secondary: '#D1AB3E', text: '#FFFFFF', mascot: 'CHAKRA' },
  { code: 'RCB',  name: 'Royal Challengers Bengaluru', short: 'Bengaluru', primary: '#E11D2A', dark: '#6E0C12', secondary: '#D4AF37', text: '#FFFFFF', mascot: 'ROYAL' },
  { code: 'KKR',  name: 'Kolkata Knight Riders',       short: 'Kolkata',   primary: '#6D3FA6', dark: '#2E144D', secondary: '#F2C037', text: '#FFFFFF', mascot: 'KNIGHT' },
  { code: 'SRH',  name: 'Sunrisers Hyderabad',         short: 'Hyderabad', primary: '#FF6A13', dark: '#8C3100', secondary: '#111827', text: '#FFFFFF', mascot: 'SUN' },
  { code: 'RR',   name: 'Rajasthan Royals',            short: 'Rajasthan', primary: '#EA1A85', dark: '#7D0946', secondary: '#254AA5', text: '#FFFFFF', mascot: 'CROWN' },
  { code: 'DC',   name: 'Delhi Capitals',              short: 'Delhi',     primary: '#0084D6', dark: '#00426E', secondary: '#EF1B23', text: '#FFFFFF', mascot: 'TIGER' },
  { code: 'PBKS', name: 'Punjab Kings',                short: 'Punjab',    primary: '#DC2626', dark: '#700F0F', secondary: '#E5E7EB', text: '#FFFFFF', mascot: 'SHIELD' },
  { code: 'GT',   name: 'Gujarat Titans',              short: 'Gujarat',   primary: '#334E82', dark: '#131E36', secondary: '#C9A962', text: '#FFFFFF', mascot: 'BOLT' },
  { code: 'LSG',  name: 'Lucknow Super Giants',        short: 'Lucknow',   primary: '#00A3E0', dark: '#005173', secondary: '#F37021', text: '#FFFFFF', mascot: 'WINGS' },
];

// Rich multi-layered franchise crests + auto-cached real logos from Wikipedia REST API
const TEAM_LOGO_CACHE_KEY = 'versus_ipl_team_logos_v1';
let teamLogoCache = {};
try { teamLogoCache = JSON.parse(localStorage.getItem(TEAM_LOGO_CACHE_KEY)) || {}; } catch (_) {}
const teamLogoPending = new Set();

const WIKI_TEAM_PAGES = {
  CSK:  'Chennai_Super_Kings',
  MI:   'Mumbai_Indians',
  RCB:  'Royal_Challengers_Bengaluru',
  KKR:  'Kolkata_Knight_Riders',
  SRH:  'Sunrisers_Hyderabad',
  RR:   'Rajasthan_Royals',
  DC:   'Delhi_Capitals',
  PBKS: 'Punjab_Kings',
  GT:   'Gujarat_Titans',
  LSG:  'Lucknow_Super_Giants',
};

function fetchRealTeamLogo(code) {
  if (!WIKI_TEAM_PAGES[code] || teamLogoCache[code] !== undefined || teamLogoPending.has(code) || !navigator.onLine) return;
  teamLogoPending.add(code);
  fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(WIKI_TEAM_PAGES[code])}`)
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      const url = data?.thumbnail?.source || '';
      teamLogoCache[code] = url;
      try { localStorage.setItem(TEAM_LOGO_CACHE_KEY, JSON.stringify(teamLogoCache)); } catch (_) {}
      if (url) {
        document.querySelectorAll(`[data-team-logo="${code}"]`).forEach(el => {
          el.innerHTML = `<img src="${url}" alt="${code}" style="width:100%;height:100%;object-fit:contain;border-radius:50%;background:rgba(255,255,255,0.92);padding:1px;" onerror="this.remove();" />`;
        });
      }
    })
    .catch(() => {})
    .finally(() => teamLogoPending.delete(code));
}

function getTeamLogoSvg(code, size = 34) {
  const t = IPL_TEAMS.find(x => x.code === code) || IPL_TEAMS[0];
  const s = t.secondary;
  const fg = t.text;
  const realUrl = teamLogoCache[code];
  if (realUrl) {
    return `<span data-team-logo="${code}" style="display:inline-flex;width:${size}px;height:${size}px;border-radius:50%;overflow:hidden;background:rgba(255,255,255,0.94);padding:1px;align-items:center;justify-content:center;"><img src="${realUrl}" alt="${code}" style="width:100%;height:100%;object-fit:contain;" onerror="this.parentElement.innerHTML='';" /></span>`;
  }
  if (realUrl === undefined) {
    setTimeout(() => fetchRealTeamLogo(code), 80);
  }
  const paths = {
    CSK: `<defs><linearGradient id="gCSK" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFE066"/><stop offset="100%" stop-color="#D97706"/></linearGradient></defs><path d="M12 1.8L3.5 5.5v6.8c0 5.4 3.6 9.8 8.5 10.9 4.9-1.1 8.5-5.5 8.5-10.9V5.5L12 1.8z" fill="url(#gCSK)" stroke="#1C3F94" stroke-width="1.4"/><path d="M6.2 15.5l1.6-6.2 4.2 3.3 4.2-3.3 1.6 6.2H6.2zm1.8 2.2h8v1.8H8v-1.8z" fill="#1C3F94"/><circle cx="12" cy="7.5" r="1.4" fill="#1C3F94"/>`,
    MI:  `<circle cx="12" cy="12" r="10" fill="#004BA0" stroke="#D1AB3E" stroke-width="1.6"/><path d="M12 3.2v17.6M3.2 12h17.6M5.8 5.8l12.4 12.4M18.2 5.8L5.8 18.2" stroke="#60A5FA" stroke-width="1.3"/><circle cx="12" cy="12" r="4.8" fill="#D1AB3E"/><text x="12" y="13.8" text-anchor="middle" font-size="6" font-weight="900" fill="#002B5C">MI</text>`,
    RCB: `<path d="M12 1.6L4 5.2v7.2c0 5.1 3.5 9.2 8 10.2 4.5-1 8-5.1 8-10.2V5.2L12 1.6z" fill="#111827" stroke="#D4AF37" stroke-width="1.5"/><path d="M12 3.6l6 2.8v5.8c0 3.9-2.5 7-6 7.9-3.5-.9-6-4-6-7.9V6.4l6-2.8z" fill="#DC2626"/><path d="M8.5 10.5L12 6.8l3.5 3.7-1 4.8h-5l-1-4.8z" fill="#FBBF24"/>`,
    KKR: `<path d="M12 1.8L3.8 5.4v6.9c0 5.1 3.5 9.3 8.2 10.4 4.7-1.1 8.2-5.3 8.2-10.4V5.4L12 1.8z" fill="#2E144D" stroke="#F2C037" stroke-width="1.6"/><path d="M8.2 17V9l3.8-3.8L15.8 9v8h-2.3v-4h-3v4H8.2z" fill="#F2C037"/><rect x="9.5" y="10.2" width="5" height="1.5" fill="#2E144D"/>`,
    SRH: `<circle cx="12" cy="12" r="10" fill="#111827" stroke="#FF6A13" stroke-width="1.6"/><circle cx="12" cy="12.5" r="4.6" fill="#FF6A13"/><path d="M12 3v3M4.8 7.2l2.4 1.6M19.2 7.2l-2.4 1.6M3.6 13h2.8M17.6 13h2.8M7.5 17.5h9" stroke="#FBBF24" stroke-width="1.8" stroke-linecap="round"/>`,
    RR:  `<circle cx="12" cy="12" r="10" fill="#EA1A85" stroke="#254AA5" stroke-width="1.6"/><path d="M4.8 16l2.1-7.4 3.5 2.7L12 6.6l1.6 4.7 3.5-2.7 2.1 7.4H4.8z" fill="#FFFFFF"/><rect x="5.8" y="17.2" width="12.4" height="2" rx="1" fill="#FDE047"/>`,
    DC:  `<path d="M12 1.8L3.8 5.4v6.8c0 5.1 3.5 9.3 8.2 10.4 4.7-1.1 8.2-5.3 8.2-10.4V5.4L12 1.8z" fill="#00426E" stroke="#EF1B23" stroke-width="1.5"/><path d="M7.2 16.4L12 6.2l4.8 10.2h-2.5L12 11.4l-2.3 5H7.2z" fill="#FFFFFF"/><circle cx="12" cy="14.8" r="1.4" fill="#EF1B23"/>`,
    PBKS:`<path d="M12 1.6L3.6 5.2v7.1c0 5.2 3.6 9.4 8.4 10.5 4.8-1.1 8.4-5.3 8.4-10.5V5.2L12 1.6z" fill="#B91C1C" stroke="#E5E7EB" stroke-width="1.5"/><path d="M7 9.2l2.4 2.2L12 6.6l2.6 4.8L17 9.2l-1.4 7.8H8.4L7 9.2z" fill="#FDE68A"/>`,
    GT:  `<path d="M12 1.8L3.6 6.8l3.2 11.6L12 22.2l5.2-3.8L20.4 6.8 12 1.8z" fill="#131E36" stroke="#C9A962" stroke-width="1.6"/><path d="M13.3 4.2L7 12.8h4.9l-1.2 7 6.3-8.6h-4.9l1.2-7z" fill="#C9A962"/>`,
    LSG: `<circle cx="12" cy="12" r="10" fill="#005173" stroke="#F37021" stroke-width="1.6"/><path d="M3.2 12.6c4.2-1 7.2-3.6 8.8-7.4 1.6 3.8 4.6 6.4 8.8 7.4-4.2 1-7.2 3.6-8.8 7.4-1.6-3.8-4.6-6.4-8.8-7.4z" fill="#38BDF8"/><circle cx="12" cy="12.6" r="2.7" fill="#F37021" stroke="#FFFFFF" stroke-width="1"/>`,
  };
  return `<span data-team-logo="${code}" style="display:inline-flex;width:${size}px;height:${size}px;align-items:center;justify-content:center;"><svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${paths[code] || paths.CSK}</svg></span>`;
}

const COUNTRY_FLAGS = {
  'India': '🇮🇳',
  'Australia': '🇦🇺',
  'England': '🏴',
  'South Africa': '🇿🇦',
  'New Zealand': '🇳🇿',
  'West Indies': '🌴',
  'Sri Lanka': '🇱🇰',
  'Afghanistan': '🇦🇫',
  'Bangladesh': '🇧🇩',
};

// Curated real career IPL stats overrides for marquee stars:
// [Matches, Runs, SR, Avg, Wkts, Eco]
const STAR_STATS = {
  'Virat Kohli':         [267, 8661, 132.8, 39.5, 4, 8.8],
  'Rohit Sharma':        [272, 7046, 132.1, 29.7, 15, 8.0],
  'MS Dhoni':            [278, 5439, 137.5, 38.3, 0, 0],
  'Jasprit Bumrah':      [145, 68,   65.4,  11.3, 183, 7.2],
  'Hardik Pandya':       [152, 2749, 146.9, 28.1, 78, 9.1],
  'Suryakumar Yadav':    [166, 4311, 148.6, 35.1, 0, 0],
  'Ruturaj Gaikwad':     [71,  2502, 137.4, 40.4, 0, 0],
  'Sanju Samson':        [177, 4704, 139.0, 30.9, 0, 0],
  'Shivam Dube':         [79,  1859, 144.4, 29.5, 5, 9.6],
  'Ravindra Jadeja':     [254, 3260, 130.0, 27.9, 170, 7.6],
  'Rishabh Pant':        [125, 3553, 148.9, 34.2, 0, 0],
  'KL Rahul':            [145, 5222, 136.0, 46.2, 0, 0],
  'Shubman Gill':        [118, 3866, 138.7, 39.5, 0, 0],
  'Rashid Khan':         [136, 585,  161.2, 14.6, 158, 6.9],
  'Jos Buttler':         [121, 4120, 149.4, 39.2, 0, 0],
  'Yashasvi Jaiswal':    [67,  2166, 152.9, 34.4, 0, 0],
  'Shreyas Iyer':        [133, 3731, 133.2, 34.2, 0, 0],
  'Yuzvendra Chahal':    [174, 37,   42.5,  5.3,  221, 7.9],
  'Arshdeep Singh':      [82,  31,   73.8,  7.8,  97,  8.8],
  'Sunil Narine':        [189, 1780, 165.8, 17.6, 192, 6.7],
  'Andre Russell':       [140, 2651, 174.1, 28.2, 123, 9.5],
  'Rinku Singh':         [59,  1099, 145.2, 30.5, 0, 0],
  'Pat Cummins':         [72,  612,  148.9, 18.5, 79,  8.8],
  'Travis Head':         [38,  1146, 171.8, 36.9, 2,   10.2],
  'Heinrich Klaasen':    [49,  1480, 168.4, 41.1, 0, 0],
  'Abhishek Sharma':     [77,  1816, 163.0, 27.1, 11,  8.5],
  'Ishan Kishan':        [119, 2998, 137.6, 29.1, 0, 0],
  'Mohammed Siraj':      [108, 109,  86.5,  10.9, 109, 8.6],
  'Bhuvneshwar Kumar':   [190, 320,  94.1,  9.4,  198, 7.6],
  'Josh Hazlewood':      [39,  19,   79.2,  9.5,  57,  8.1],
  'Kagiso Rabada':       [84,  212,  104.9, 11.8, 119, 8.5],
  'Trent Boult':         [120, 85,   93.4,  8.5,  143, 8.3],
  'Kuldeep Yadav':       [98,  199,  89.6,  11.7, 102, 8.0],
  'Axar Patel':          [162, 1916, 133.7, 22.8, 128, 7.3],
  'Nicholas Pooran':     [90,  2293, 168.9, 34.2, 0, 0],
  'Mitchell Starc':      [52,  105,  97.2,  11.6, 65,  8.7],
  'Phil Salt':           [34,  1056, 175.7, 34.1, 0, 0],
  'Rajat Patidar':       [42,  1111, 154.7, 31.7, 0, 0],
  'Matheesha Pathirana': [32,  0,    0,     0,    47,  8.6],
  'Cameron Green':       [31,  707,  153.7, 41.6, 16,  9.0],
  'Ben Stokes':          [45,  935,  133.9, 24.6, 28,  8.6],
  'Varun Chakaravarthy': [84,  26,   54.1,  6.5,  100, 7.5],
  'Harshal Patel':       [119, 268,  127.6, 11.2, 151, 8.8],
  'Noor Ahmad':          [37,  24,   63.2,  6.0,  48,  7.7],
  'Tilak Varma':         [54,  1499, 144.4, 37.5, 0, 0],
  'Nitish Kumar Reddy':  [28,  485,  134.0, 26.9, 5, 9.8],
  'Sai Sudharsan':       [40,  1793, 145.9, 49.8, 0, 0],
  'Riyan Parag':         [84,  1566, 141.6, 26.1, 4, 9.4],
  'Dhruv Jurel':         [42,  680,  151.8, 30.9, 0, 0],
  'Krunal Pandya':       [142, 1756, 132.9, 22.8, 93, 7.4],
  'Tim David':           [50,  846,  173.4, 31.3, 0, 0],
  'Glenn Maxwell':       [141, 2819, 155.1, 24.3, 41, 8.3],
  'Marcus Stoinis':      [109, 2026, 145.0, 27.8, 43, 9.5],
  'Vaibhav Suryavanshi': [14,  495,  188.2, 38.1, 0, 0],
  'Tristan Stubbs':      [32,  705,  169.5, 44.1, 4, 7.9],
  'Jofra Archer':        [52,  255,  152.7, 17.0, 59, 7.4],
  'David Miller':        [141, 3077, 139.2, 35.8, 0, 0],
  'Mayank Yadav':        [9,   0,    0,     0,    12,  7.4],
  'Ravi Bishnoi':        [77,  36,   76.6,  6.0,  72,  8.2],
  'Harshit Rana':        [34,  12,   75.0,  6.0,  40,  9.2],
  'Deepak Chahar':       [95,  117,  131.5, 13.0, 88,  8.1],
  'T Natarajan':         [63,  3,    60.0,  3.0,  67,  8.9],
  'Khaleel Ahmed':       [71,  15,   62.5,  5.0,  89,  8.9],
  'Prasidh Krishna':     [66,  9,    50.0,  4.5,  74,  8.7],
  'Mohammed Shami':      [119, 74,   90.2,  6.7,  133, 8.6],
  'Venkatesh Iyer':      [62,  1468, 137.3, 29.9, 3, 10.6],
  'Devdutt Padikkal':    [74,  1806, 126.9, 25.8, 0, 0],
  'Jitesh Sharma':       [55,  991,  157.1, 25.4, 0, 0],
  'Ajinkya Rahane':      [198, 5032, 125.0, 30.1, 1, 5.0],
  'Quinton de Kock':     [115, 3309, 134.0, 31.2, 0, 0],
  'Rahul Tewatia':       [107, 1112, 138.6, 26.5, 32, 7.9],
  'Washington Sundar':   [66,  511,  122.2, 16.5, 39, 7.6],
  'Marco Jansen':        [35,  141,  115.6, 14.1, 36, 9.2],
  'Will Jacks':          [21,  463,  161.3, 25.7, 6, 8.7],
  'Prabhsimran Singh':   [51,  1305, 151.9, 26.6, 0, 0],
  'Shashank Singh':      [41,  773,  158.7, 42.9, 1, 10.0],
  'Ayush Badoni':        [56,  963,  138.6, 26.8, 2, 7.0],
  'Nitish Rana':         [118, 2853, 136.4, 28.5, 10, 8.3],
  'Sandeep Sharma':      [137, 54,   79.4,  9.0,  146, 8.0],
  'Rachin Ravindra':     [18,  413,  142.9, 24.3, 0, 0],
  'Avesh Khan':          [76,  41,   113.9, 13.7, 87,  9.0],
  'Tushar Deshpande':    [46,  21,   91.3,  7.0,  51,  9.6],
  'Ravichandran Ashwin': [221, 833,  118.2, 13.0, 187, 7.2],
  'Nahid Rana':          [6,   4,    50.0,  4.0,  11,  8.3],
  'Siddharth Joon':      [8,   218,  154.6, 36.3, 0, 0],
  'Bailapudi Yeswanth':  [7,   14,   93.3,  7.0,  13,  7.1],
  // --- All-Time IPL Legends (2008–2024) ---
  'Sachin Tendulkar':    [78,  2334, 119.8, 34.8, 0, 0],
  'AB de Villiers':      [184, 5162, 151.7, 39.7, 0, 0],
  'Chris Gayle':         [142, 4965, 149.0, 39.7, 18, 7.9],
  'Suresh Raina':        [205, 5528, 136.7, 32.5, 25, 7.4],
  'Lasith Malinga':      [122, 88,   88.9,  6.8,  170, 7.1],
  'Shane Warne':         [55,  198,  92.5,  10.4, 57, 7.3],
  'Gautam Gambhir':      [154, 4217, 123.9, 31.2, 0, 0],
  'Yuvraj Singh':        [132, 2750, 129.7, 24.8, 36, 7.4],
  'Virender Sehwag':     [104, 2728, 155.4, 27.6, 6, 10.3],
  'Adam Gilchrist':      [80,  2069, 138.4, 27.2, 0, 0],
  'Jacques Kallis':      [98,  2427, 109.2, 28.6, 65, 7.9],
  'Shane Watson':        [145, 3874, 137.9, 31.0, 92, 7.9],
  'Michael Hussey':      [59,  1977, 122.6, 38.8, 0, 0],
  'Brendon McCullum':    [109, 2880, 131.7, 27.7, 0, 0],
  'Yusuf Pathan':        [174, 3204, 143.0, 29.1, 42, 7.4],
  'Zaheer Khan':         [100, 117,  83.0,  7.8,  102, 7.6],
  'Harbhajan Singh':     [163, 833,  138.1, 15.7, 150, 7.1],
  'Dale Steyn':          [95,  167,  103.1, 9.8,  97, 6.9],
  'Dwayne Bravo':        [161, 1560, 129.6, 22.6, 183, 8.4],
  'Kieron Pollard':      [189, 3412, 147.3, 28.7, 69, 8.8],
  'Shikhar Dhawan':      [222, 6769, 127.1, 35.3, 4, 8.3],
  'Robin Uthappa':       [205, 4952, 130.4, 27.5, 0, 0],
  'Ambati Rayudu':       [204, 4348, 127.5, 28.2, 0, 0],
  'David Warner':        [184, 6565, 139.8, 40.5, 0, 0],
  'Kane Williamson':     [79,  2128, 125.6, 35.5, 0, 0],
  'Anil Kumble':         [42,  35,   74.5,  8.8,  45, 6.6],
  'Rahul Dravid':        [89,  2174, 115.5, 28.2, 0, 0],
  'Sourav Ganguly':      [59,  1349, 106.8, 25.5, 10, 7.9],
  'Matthew Hayden':      [32,  1107, 137.5, 36.9, 0, 0],
  'Andrew Symonds':      [39,  974,  129.9, 36.1, 20, 7.7],
  'Sanath Jayasuriya':   [30,  768,  144.4, 27.4, 13, 8.0],
  'Shaun Marsh':         [71,  2477, 132.7, 40.0, 0, 0],
  'Murali Vijay':        [106, 2619, 121.9, 26.2, 0, 0],
  'Imran Tahir':         [59,  33,   86.8,  8.3,  82, 7.8],
  'Muttiah Muralitharan':[66,  20,   66.7,  5.0,  63, 6.7],
  'Dinesh Karthik':      [257, 4842, 135.4, 26.3, 0, 0],
  'Wriddhiman Saha':     [170, 2934, 127.6, 24.2, 0, 0],
  'Amit Mishra':         [162, 381,  89.6,  11.9, 174, 7.4],
  'Piyush Chawla':       [192, 624,  110.8, 12.2, 192, 8.0],
  'Umesh Yadav':         [148, 127,  98.4,  9.8,  144, 8.4],
  'Ashish Nehra':        [88,  41,   83.7,  6.8,  106, 7.8],
  'Irfan Pathan':        [103, 1139, 120.4, 21.5, 80, 7.8],
  'Chris Morris':        [81,  617,  155.8, 22.0, 95, 8.0],
  'Shakib Al Hasan':     [71,  793,  124.5, 19.8, 63, 7.4],
  'Mitchell Johnson':    [54,  163,  102.5, 10.9, 61, 8.3],
  'Morne Morkel':        [70,  126,  117.8, 10.5, 77, 7.7],
  'Parthiv Patel':       [139, 2848, 120.8, 22.6, 0, 0],
  'Aaron Finch':         [92,  2091, 128.2, 25.2, 1, 10.0],
  'Mayank Agarwal':      [127, 2661, 133.1, 22.7, 0, 0],
  'Kevin Pietersen':     [36,  1001, 134.7, 37.1, 7, 7.5],
  'Albie Morkel':        [91,  974,  141.9, 24.4, 85, 8.2],
  'RP Singh':            [82,  52,   70.3,  6.5,  90, 7.9],
  'Pragyan Ojha':        [92,  16,   59.3,  4.0,  89, 7.4],
  'Praveen Kumar':       [119, 340,  107.6, 9.7,  90, 7.7],
  'Vinay Kumar':         [105, 310,  108.8, 10.7, 105, 8.4],
  'Mitchell McClenaghan':[56,  85,   114.9, 8.5,  71, 8.5],
  'JP Duminy':           [83,  2029, 124.0, 39.8, 23, 7.4],
  'Hashim Amla':         [16,  577,  141.8, 44.4, 0, 0],
  'Glenn McGrath':       [14,  4,    80.0,  4.0,  12, 6.6],
  'VVS Laxman':          [20,  282,  105.6, 15.7, 0, 0],
  'Brad Hogg':           [21,  18,   94.7,  9.0,  23, 7.5],
  'Brett Lee':           [38,  124,  121.6, 12.4, 25, 7.5],
  'Sreesanth':           [44,  34,   64.2,  11.3, 40, 8.1],
  'James Faulkner':      [60,  527,  135.5, 21.1, 59, 8.7],
  'Nathan Coulter-Nile': [38,  182,  118.2, 14.0, 48, 7.7],
  'Sohail Tanvir':       [11,  36,   116.1, 12.0, 22, 6.5],
  'Ross Taylor':         [55,  1017, 123.7, 25.4, 0, 0],
  'Kumar Sangakkara':    [71,  1687, 121.2, 26.0, 0, 0],
  'Mahela Jayawardene':  [80,  1865, 123.2, 28.7, 0, 0],
  'Tillakaratne Dilshan':[52,  1153, 114.5, 26.8, 5, 8.0],
  'Eoin Morgan':         [83,  1405, 122.6, 22.7, 0, 0],
  'Shahid Afridi':       [10,  81,   176.1, 10.1, 9, 7.5],
};

// Deterministic realistic fallback stats for uncapped / emerging players
function hashNum(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

function computeStats(name, role) {
  if (STAR_STATS[name]) {
    const [m, r, sr, avg, w, eco] = STAR_STATS[name];
    return { matches: m, runs: r, sr, avg, wickets: w, eco };
  }
  const h = hashNum(name);
  const matches = 6 + (h % 48);
  if (role === 'BAT' || role === 'WK') {
    const runs = Math.round(matches * (18 + (h % 20)));
    const sr = Number((126 + (h % 36)).toFixed(1));
    const avg = Number((21 + (h % 18) + (h % 9) * 0.1).toFixed(1));
    return { matches, runs, sr, avg, wickets: 0, eco: 0 };
  }
  if (role === 'BOWL') {
    const wickets = Math.max(4, Math.round(matches * (0.9 + (h % 5) * 0.12)));
    const eco = Number((7.2 + (h % 22) * 0.1).toFixed(1));
    const runs = Math.round(matches * (1 + (h % 4)));
    return { matches, runs, sr: 88, avg: 9.5, wickets, eco };
  }
  // All-rounder
  const runs = Math.round(matches * (12 + (h % 16)));
  const sr = Number((132 + (h % 32)).toFixed(1));
  const avg = Number((18 + (h % 15)).toFixed(1));
  const wickets = Math.max(3, Math.round(matches * (0.55 + (h % 5) * 0.1)));
  const eco = Number((7.6 + (h % 18) * 0.1).toFixed(1));
  return { matches, runs, sr, avg, wickets, eco };
}

function formatStatChips(player) {
  const st = player.stats || computeStats(player.name, player.role);
  if (player.role === 'BOWL') {
    return [
      { label: 'MAT', value: st.matches },
      { label: 'WKTS', value: st.wickets },
      { label: 'ECO', value: st.eco ? st.eco.toFixed(1) : '—' },
      { label: 'RUNS', value: st.runs },
    ];
  }
  if (player.role === 'AR') {
    return [
      { label: 'MAT', value: st.matches },
      { label: 'RUNS', value: st.runs },
      { label: 'SR', value: st.sr ? st.sr.toFixed(1) : '—' },
      { label: 'WKTS', value: st.wickets },
    ];
  }
  return [
    { label: 'MAT', value: st.matches },
    { label: 'RUNS', value: st.runs },
    { label: 'SR', value: st.sr ? st.sr.toFixed(1) : '—' },
    { label: 'AVG', value: st.avg ? st.avg.toFixed(1) : '—' },
  ];
}

// Helper: [name, country, isOverseas, role, basePriceL, seasonTeamsObj, note?, photoUrl?]
const RAW_PLAYERS = [
  // --- CHENNAI SUPER KINGS (CSK) ---
  ['Ruturaj Gaikwad', 'India', false, 'BAT', 200, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }, 'Captain'],
  ['MS Dhoni', 'India', false, 'WK', 200, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK (Mentor)' }, 'Legend WK'],
  ['Sanju Samson', 'India', false, 'WK', 200, { 2025: 'RR', 2026: 'CSK', 2027: 'CSK' }, 'Star WK-Bat'],
  ['Shivam Dube', 'India', false, 'AR', 200, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }, 'Power Hitter'],
  ['Noor Ahmad', 'Afghanistan', true, 'BOWL', 200, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }, 'Wrist Spin'],
  ['Dewald Brevis', 'South Africa', true, 'BAT', 100, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }],
  ['Rachin Ravindra', 'New Zealand', true, 'AR', 150, { 2025: 'CSK', 2026: 'CSK', 2027: 'SRH' }],
  ['Khaleel Ahmed', 'India', false, 'BOWL', 150, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }],
  ['Rahul Chahar', 'India', false, 'BOWL', 100, { 2025: 'SRH', 2026: 'CSK', 2027: 'CSK' }],
  ['Anshul Kamboj', 'India', false, 'AR', 50, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }],
  ['Nathan Ellis', 'Australia', true, 'BOWL', 150, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }],
  ['Mukesh Choudhary', 'India', false, 'BOWL', 50, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }],
  ['Ayush Mhatre', 'India', false, 'BAT', 30, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }],
  ['Urvil Patel', 'India', false, 'WK', 30, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }],
  ['Jamie Overton', 'England', true, 'AR', 150, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }],
  ['Akeal Hosein', 'West Indies', true, 'BOWL', 100, { 2026: 'CSK', 2027: 'CSK' }],
  ['Sarfaraz Khan', 'India', false, 'BAT', 75, { 2026: 'CSK', 2027: 'CSK' }],
  ['Shreyas Gopal', 'India', false, 'BOWL', 50, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }],
  ['Gurjapneet Singh', 'India', false, 'BOWL', 30, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }],
  ['Kartik Sharma', 'India', false, 'WK', 30, { 2026: 'CSK', 2027: 'CSK' }, 'Uncapped star'],
  ['Prashant Veer', 'India', false, 'AR', 30, { 2026: 'CSK', 2027: 'CSK' }, '2026 big buy'],
  ['Matt Henry', 'New Zealand', true, 'BOWL', 150, { 2026: 'CSK', 2027: 'DC' }],
  ['Jack Edwards', 'Australia', true, 'AR', 100, { 2027: 'CSK' }, '2027 trade'],
  ['Nitish Rana', 'India', false, 'AR', 150, { 2025: 'RR', 2026: 'RR', 2027: 'CSK' }],
  ['Avesh Khan', 'India', false, 'BOWL', 150, { 2025: 'LSG', 2026: 'RR', 2027: 'CSK' }],
  ['Tushar Deshpande', 'India', false, 'BOWL', 100, { 2025: 'RR', 2026: 'RR', 2027: 'CSK' }],
  ['Ravichandran Ashwin', 'India', false, 'AR', 200, { 2025: 'CSK' }],
  ['Devon Conway', 'New Zealand', true, 'BAT', 200, { 2025: 'CSK' }],
  ['Sam Curran', 'England', true, 'AR', 200, { 2025: 'CSK' }],

  // --- MUMBAI INDIANS (MI) ---
  ['Jasprit Bumrah', 'India', false, 'BOWL', 200, { 2025: 'MI', 2026: 'MI', 2027: 'MI' }, 'Pace Spearhead'],
  ['Rohit Sharma', 'India', false, 'BAT', 200, { 2025: 'MI', 2026: 'MI', 2027: 'MI' }, 'Hitman'],
  ['Hardik Pandya', 'India', false, 'AR', 200, { 2025: 'MI', 2026: 'MI', 2027: 'MI' }, 'Captain'],
  ['Suryakumar Yadav', 'India', false, 'BAT', 200, { 2025: 'MI', 2026: 'MI', 2027: 'MI' }, 'SKY'],
  ['Tilak Varma', 'India', false, 'BAT', 200, { 2025: 'MI', 2026: 'MI', 2027: 'MI' }],
  ['Matheesha Pathirana', 'Sri Lanka', true, 'BOWL', 200, { 2025: 'CSK', 2026: 'KKR', 2027: 'MI' }, '₹28 Cr Record'],
  ['Naman Dhir', 'India', false, 'AR', 75, { 2025: 'MI', 2026: 'MI', 2027: 'MI' }],
  ['Mitchell Santner', 'New Zealand', true, 'AR', 150, { 2025: 'MI', 2026: 'MI', 2027: 'MI' }],
  ['Ryan Rickelton', 'South Africa', true, 'WK', 100, { 2025: 'MI', 2026: 'MI' }],
  ['Will Jacks', 'England', true, 'AR', 200, { 2025: 'MI', 2026: 'MI' }],
  ['Shardul Thakur', 'India', false, 'AR', 150, { 2025: 'LSG', 2026: 'MI', 2027: 'MI' }],
  ['Sherfane Rutherford', 'West Indies', true, 'BAT', 150, { 2025: 'GT', 2026: 'MI', 2027: 'MI' }],
  ['Deepak Chahar', 'India', false, 'BOWL', 150, { 2025: 'MI', 2026: 'MI', 2027: 'LSG' }],
  ['Trent Boult', 'New Zealand', true, 'BOWL', 200, { 2025: 'MI', 2026: 'MI', 2027: 'PBKS' }],
  ['Karn Sharma', 'India', false, 'BOWL', 50, { 2025: 'MI', 2026: 'MI' }],
  ['Allah Ghazanfar', 'Afghanistan', true, 'BOWL', 75, { 2025: 'MI', 2026: 'MI' }],
  ['Reece Topley', 'England', true, 'BOWL', 150, { 2025: 'MI', 2026: 'MI' }],
  ['Corbin Bosch', 'South Africa', true, 'AR', 75, { 2025: 'MI', 2026: 'MI' }],
  ['Robin Minz', 'India', false, 'WK', 30, { 2025: 'MI', 2026: 'MI' }],
  ['Ashwani Kumar', 'India', false, 'BOWL', 30, { 2025: 'MI', 2026: 'MI' }],

  // --- ROYAL CHALLENGERS BENGALURU (RCB) ---
  ['Virat Kohli', 'India', false, 'BAT', 200, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }, 'King Kohli'],
  ['Rajat Patidar', 'India', false, 'BAT', 200, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }, 'Captain'],
  ['Phil Salt', 'England', true, 'WK', 200, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }],
  ['Josh Hazlewood', 'Australia', true, 'BOWL', 200, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }],
  ['Bhuvneshwar Kumar', 'India', false, 'BOWL', 200, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }],
  ['Krunal Pandya', 'India', false, 'AR', 150, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }],
  ['Tim David', 'Australia', true, 'AR', 200, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }],
  ['Jitesh Sharma', 'India', false, 'WK', 150, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }],
  ['Devdutt Padikkal', 'India', false, 'BAT', 100, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }],
  ['Venkatesh Iyer', 'India', false, 'AR', 200, { 2025: 'KKR', 2026: 'RCB', 2027: 'RCB' }],
  ['Yash Dayal', 'India', false, 'BOWL', 100, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }],
  ['Suyash Sharma', 'India', false, 'BOWL', 75, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }],
  ['Rasikh Dar', 'India', false, 'BOWL', 75, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }],
  ['Nuwan Thushara', 'Sri Lanka', true, 'BOWL', 100, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }],
  ['Romario Shepherd', 'West Indies', true, 'AR', 150, { 2025: 'RCB', 2026: 'RCB' }],
  ['Liam Livingstone', 'England', true, 'AR', 200, { 2025: 'RCB' }],
  ['Jacob Bethell', 'England', true, 'AR', 100, { 2025: 'RCB', 2026: 'RCB' }],
  ['Jordan Cox', 'England', true, 'WK', 75, { 2026: 'RCB', 2027: 'RCB' }],
  ['Jacob Duffy', 'New Zealand', true, 'BOWL', 100, { 2026: 'RCB', 2027: 'RCB' }],
  ['Shahrukh Khan', 'India', false, 'BAT', 100, { 2025: 'GT', 2026: 'GT', 2027: 'RCB' }],
  ['Tom Curran', 'England', true, 'AR', 100, { 2027: 'RCB' }],
  ['Swapnil Singh', 'India', false, 'AR', 50, { 2025: 'RCB', 2026: 'RCB' }],
  ['Vicky Ostwal', 'India', false, 'BOWL', 30, { 2026: 'RCB', 2027: 'RCB' }],
  ['Abhinandan Singh', 'India', false, 'BOWL', 30, { 2025: 'RCB', 2026: 'RCB', 2027: 'RCB' }],
  ['Manvanth Kumar', 'India', false, 'AR', 30, { 2027: 'RCB' }],
  ['Kanishk Chouhan', 'India', false, 'AR', 30, { 2026: 'RCB', 2027: 'RCB' }],

  // --- KOLKATA KNIGHT RIDERS (KKR) ---
  ['Rinku Singh', 'India', false, 'BAT', 200, { 2025: 'KKR', 2026: 'KKR', 2027: 'KKR' }],
  ['Sunil Narine', 'West Indies', true, 'AR', 200, { 2025: 'KKR', 2026: 'KKR', 2027: 'KKR' }],
  ['Varun Chakaravarthy', 'India', false, 'BOWL', 200, { 2025: 'KKR', 2026: 'KKR', 2027: 'KKR' }],
  ['Harshit Rana', 'India', false, 'BOWL', 150, { 2025: 'KKR', 2026: 'KKR', 2027: 'KKR' }],
  ['Andre Russell', 'West Indies', true, 'AR', 200, { 2025: 'KKR', 2026: 'KKR' }],
  ['Cameron Green', 'Australia', true, 'AR', 200, { 2026: 'KKR', 2027: 'KKR' }, '₹25.2 Cr Buy'],
  ['Ben Stokes', 'England', true, 'AR', 200, { 2027: 'KKR' }, '2027 Captain'],
  ['Dan Lawrence', 'England', true, 'AR', 150, { 2027: 'KKR' }],
  ['Nehal Wadhera', 'India', false, 'BAT', 100, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'KKR' }],
  ['Ramandeep Singh', 'India', false, 'AR', 100, { 2025: 'KKR', 2026: 'KKR', 2027: 'KKR' }],
  ['Angkrish Raghuvanshi', 'India', false, 'BAT', 75, { 2025: 'KKR', 2026: 'KKR', 2027: 'KKR' }],
  ['Vaibhav Arora', 'India', false, 'BOWL', 75, { 2025: 'KKR', 2026: 'KKR', 2027: 'KKR' }],
  ['Anukul Roy', 'India', false, 'AR', 50, { 2025: 'KKR', 2026: 'KKR', 2027: 'KKR' }],
  ['Ajinkya Rahane', 'India', false, 'BAT', 150, { 2025: 'KKR', 2026: 'KKR' }],
  ['Quinton de Kock', 'South Africa', true, 'WK', 200, { 2025: 'KKR' }],
  ['Mustafizur Rahman', 'Bangladesh', true, 'BOWL', 150, { 2026: 'KKR' }],
  ['Finn Allen', 'New Zealand', true, 'WK', 150, { 2026: 'KKR' }],
  ['Rovman Powell', 'West Indies', true, 'BAT', 150, { 2025: 'KKR', 2026: 'KKR' }],
  ['Tim Seifert', 'New Zealand', true, 'WK', 100, { 2026: 'KKR' }],
  ['Umran Malik', 'India', false, 'BOWL', 75, { 2025: 'KKR', 2026: 'KKR' }],
  ['Rahul Tripathi', 'India', false, 'BAT', 100, { 2025: 'CSK', 2026: 'KKR', 2027: 'KKR' }],
  ['Manish Pandey', 'India', false, 'BAT', 75, { 2025: 'KKR', 2026: 'KKR' }],
  ['Anrich Nortje', 'South Africa', true, 'BOWL', 200, { 2025: 'KKR' }],
  ['Shamar Joseph', 'West Indies', true, 'BOWL', 100, { 2025: 'LSG', 2027: 'KKR' }],

  // --- SUNRISERS HYDERABAD (SRH) ---
  ['Pat Cummins', 'Australia', true, 'BOWL', 200, { 2025: 'SRH', 2026: 'SRH', 2027: 'SRH' }, 'Captain'],
  ['Travis Head', 'Australia', true, 'BAT', 200, { 2025: 'SRH', 2026: 'SRH' }, 'Opener'],
  ['Heinrich Klaasen', 'South Africa', true, 'WK', 200, { 2025: 'SRH', 2026: 'SRH', 2027: 'SRH' }],
  ['Abhishek Sharma', 'India', false, 'AR', 200, { 2025: 'SRH', 2026: 'SRH', 2027: 'SRH' }],
  ['Nitish Kumar Reddy', 'India', false, 'AR', 150, { 2025: 'SRH', 2026: 'SRH', 2027: 'SRH' }],
  ['Ishan Kishan', 'India', false, 'WK', 200, { 2025: 'SRH', 2026: 'SRH', 2027: 'SRH' }],
  ['Mohammed Shami', 'India', false, 'BOWL', 200, { 2025: 'SRH' }],
  ['Harshal Patel', 'India', false, 'BOWL', 150, { 2025: 'SRH', 2026: 'SRH', 2027: 'SRH' }],
  ['Bailapudi Yeswanth', 'India', false, 'BOWL', 30, { 2027: 'SRH' }, '₹15.25 Cr Buy'],
  ['Shai Hope', 'West Indies', true, 'WK', 150, { 2027: 'SRH' }],
  ['Abishek Porel', 'India', false, 'WK', 100, { 2025: 'DC', 2026: 'DC', 2027: 'SRH' }],
  ['Aniket Verma', 'India', false, 'BAT', 30, { 2025: 'SRH', 2026: 'SRH', 2027: 'SRH' }],
  ['Kamindu Mendis', 'Sri Lanka', true, 'AR', 75, { 2025: 'SRH', 2026: 'SRH', 2027: 'SRH' }],
  ['Brydon Carse', 'England', true, 'AR', 100, { 2026: 'SRH', 2027: 'SRH' }],
  ['Eshan Malinga', 'Sri Lanka', true, 'BOWL', 75, { 2025: 'SRH', 2026: 'SRH', 2027: 'SRH' }],
  ['Zeeshan Ansari', 'India', false, 'BOWL', 30, { 2025: 'SRH', 2026: 'SRH', 2027: 'DC' }],
  ['Jaydev Unadkat', 'India', false, 'BOWL', 75, { 2025: 'SRH', 2026: 'SRH', 2027: 'DC' }],
  ['Harsh Dubey', 'India', false, 'AR', 30, { 2026: 'SRH', 2027: 'SRH' }],

  // --- RAJASTHAN ROYALS (RR) ---
  ['Yashasvi Jaiswal', 'India', false, 'BAT', 200, { 2025: 'RR', 2026: 'RR', 2027: 'RR' }],
  ['Riyan Parag', 'India', false, 'AR', 200, { 2025: 'RR', 2026: 'RR', 2027: 'RR' }, 'Captain'],
  ['Dhruv Jurel', 'India', false, 'WK', 150, { 2025: 'RR', 2026: 'RR', 2027: 'RR' }],
  ['Ravindra Jadeja', 'India', false, 'AR', 200, { 2025: 'CSK', 2026: 'RR', 2027: 'RR' }, 'Sir Jadeja'],
  ['Vaibhav Suryavanshi', 'India', false, 'BAT', 50, { 2025: 'RR', 2026: 'RR', 2027: 'RR' }, 'Wonderkid'],
  ['Shimron Hetmyer', 'West Indies', true, 'BAT', 200, { 2025: 'RR', 2026: 'RR' }],
  ['Sandeep Sharma', 'India', false, 'BOWL', 100, { 2025: 'RR', 2026: 'RR', 2027: 'RR' }],
  ['Jofra Archer', 'England', true, 'BOWL', 200, { 2025: 'RR', 2026: 'RR', 2027: 'RR' }],
  ['Nahid Rana', 'Bangladesh', true, 'BOWL', 100, { 2027: 'RR' }, '₹15 Cr Buy'],
  ['James Coles', 'England', true, 'AR', 100, { 2027: 'RR' }],
  ['Maheesh Theekshana', 'Sri Lanka', true, 'BOWL', 150, { 2025: 'RR', 2026: 'RR' }],
  ['Wanindu Hasaranga', 'Sri Lanka', true, 'AR', 200, { 2025: 'RR', 2026: 'RR' }],
  ['Nandre Burger', 'South Africa', true, 'BOWL', 100, { 2025: 'RR', 2026: 'RR', 2027: 'RR' }],
  ['Kwena Maphaka', 'South Africa', true, 'BOWL', 75, { 2025: 'RR', 2026: 'RR' }],
  ['Shubham Dubey', 'India', false, 'BAT', 50, { 2025: 'RR', 2026: 'RR', 2027: 'RR' }],
  ['Donovan Ferreira', 'South Africa', true, 'WK', 75, { 2026: 'RR', 2027: 'RR' }],
  ['Lhuan-dre Pretorius', 'South Africa', true, 'WK', 50, { 2025: 'RR', 2026: 'RR' }],

  // --- DELHI CAPITALS (DC) ---
  ['Axar Patel', 'India', false, 'AR', 200, { 2025: 'DC', 2026: 'DC', 2027: 'DC' }],
  ['KL Rahul', 'India', false, 'WK', 200, { 2025: 'DC', 2026: 'DC', 2027: 'DC' }, 'Captain'],
  ['Rishabh Pant', 'India', false, 'WK', 200, { 2025: 'LSG', 2026: 'LSG', 2027: 'DC' }, '2027 Return'],
  ['Kuldeep Yadav', 'India', false, 'BOWL', 200, { 2025: 'DC', 2026: 'DC', 2027: 'DC' }],
  ['Tristan Stubbs', 'South Africa', true, 'WK', 200, { 2025: 'DC', 2026: 'DC', 2027: 'DC' }],
  ['Mitchell Starc', 'Australia', true, 'BOWL', 200, { 2025: 'DC', 2026: 'DC' }],
  ['T Natarajan', 'India', false, 'BOWL', 150, { 2025: 'DC', 2026: 'DC', 2027: 'DC' }],
  ['Prithvi Shaw', 'India', false, 'BAT', 100, { 2026: 'DC', 2027: 'DC' }],
  ['Mukesh Kumar', 'India', false, 'BOWL', 100, { 2025: 'DC', 2026: 'DC', 2027: 'DC' }],
  ['Ashutosh Sharma', 'India', false, 'AR', 100, { 2025: 'DC', 2026: 'DC', 2027: 'DC' }],
  ['Sameer Rizvi', 'India', false, 'BAT', 75, { 2025: 'DC', 2026: 'DC', 2027: 'DC' }],
  ['Vipraj Nigam', 'India', false, 'AR', 50, { 2025: 'DC', 2026: 'DC', 2027: 'DC' }],
  ['David Miller', 'South Africa', true, 'BAT', 200, { 2025: 'LSG', 2026: 'DC', 2027: 'DC' }],
  ['Lungi Ngidi', 'South Africa', true, 'BOWL', 100, { 2025: 'RCB', 2026: 'DC', 2027: 'DC' }],
  ['Kyle Jamieson', 'New Zealand', true, 'BOWL', 150, { 2026: 'DC', 2027: 'DC' }],
  ['Karun Nair', 'India', false, 'BAT', 75, { 2025: 'DC', 2026: 'DC' }],
  ['Jake Fraser-McGurk', 'Australia', true, 'BAT', 200, { 2025: 'DC' }],
  ['Dushmantha Chameera', 'Sri Lanka', true, 'BOWL', 100, { 2025: 'DC', 2026: 'DC' }],

  // --- PUNJAB KINGS (PBKS) ---
  ['Shreyas Iyer', 'India', false, 'BAT', 200, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }, 'Captain'],
  ['Arshdeep Singh', 'India', false, 'BOWL', 200, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Yuzvendra Chahal', 'India', false, 'BOWL', 200, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Prabhsimran Singh', 'India', false, 'WK', 150, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Shashank Singh', 'India', false, 'AR', 100, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Marcus Stoinis', 'Australia', true, 'AR', 200, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Marco Jansen', 'South Africa', true, 'AR', 200, { 2025: 'PBKS', 2026: 'PBKS' }, 'Retired pre-27'],
  ['Glenn Maxwell', 'Australia', true, 'AR', 200, { 2025: 'PBKS' }],
  ['Priyansh Arya', 'India', false, 'BAT', 50, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Harpreet Brar', 'India', false, 'AR', 75, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Lockie Ferguson', 'New Zealand', true, 'BOWL', 200, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Azmatullah Omarzai', 'Afghanistan', true, 'AR', 100, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Akash Deep', 'India', false, 'BOWL', 100, { 2025: 'LSG', 2026: 'KKR', 2027: 'PBKS' }],
  ['Xavier Bartlett', 'Australia', true, 'BOWL', 75, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Vijaykumar Vyshak', 'India', false, 'BOWL', 50, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Yash Thakur', 'India', false, 'BOWL', 50, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Musheer Khan', 'India', false, 'AR', 30, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Suryansh Shedge', 'India', false, 'AR', 30, { 2025: 'PBKS', 2026: 'PBKS', 2027: 'PBKS' }],
  ['Josh Inglis', 'Australia', true, 'WK', 200, { 2025: 'PBKS' }],

  // --- GUJARAT TITANS (GT) ---
  ['Shubman Gill', 'India', false, 'BAT', 200, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }, 'Captain'],
  ['Rashid Khan', 'Afghanistan', true, 'AR', 200, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Sai Sudharsan', 'India', false, 'BAT', 200, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Jos Buttler', 'England', true, 'WK', 200, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Mohammed Siraj', 'India', false, 'BOWL', 200, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Kagiso Rabada', 'South Africa', true, 'BOWL', 200, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Prasidh Krishna', 'India', false, 'BOWL', 150, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Washington Sundar', 'India', false, 'AR', 150, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Rahul Tewatia', 'India', false, 'AR', 100, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Glenn Phillips', 'New Zealand', true, 'AR', 200, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['R Sai Kishore', 'India', false, 'BOWL', 100, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Jason Holder', 'West Indies', true, 'AR', 150, { 2026: 'GT', 2027: 'GT' }],
  ['Anuj Rawat', 'India', false, 'WK', 50, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Kumar Kushagra', 'India', false, 'WK', 50, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Nishant Sindhu', 'India', false, 'AR', 30, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Manav Suthar', 'India', false, 'BOWL', 30, { 2025: 'GT', 2026: 'GT', 2027: 'GT' }],
  ['Ishant Sharma', 'India', false, 'BOWL', 75, { 2025: 'GT', 2026: 'GT' }],
  ['Mohsin Khan', 'India', false, 'BOWL', 100, { 2025: 'LSG', 2026: 'LSG', 2027: 'GT' }],

  // --- LUCKNOW SUPER GIANTS (LSG) ---
  ['Nicholas Pooran', 'West Indies', true, 'WK', 200, { 2025: 'LSG', 2026: 'LSG', 2027: 'LSG' }, 'Captain'],
  ['Mayank Yadav', 'India', false, 'BOWL', 150, { 2025: 'LSG', 2026: 'LSG', 2027: 'LSG' }, 'Express Pace'],
  ['Ravi Bishnoi', 'India', false, 'BOWL', 150, { 2025: 'LSG', 2026: 'LSG', 2027: 'LSG' }],
  ['Ayush Badoni', 'India', false, 'BAT', 100, { 2025: 'LSG', 2026: 'LSG', 2027: 'LSG' }],
  ['Siddharth Joon', 'India', false, 'WK', 30, { 2027: 'LSG' }, '₹19.75 Cr Uncapped'],
  ['Uday Saharan', 'India', false, 'BAT', 50, { 2027: 'LSG' }],
  ['Mitchell Marsh', 'Australia', true, 'AR', 200, { 2025: 'LSG', 2026: 'LSG' }],
  ['Aiden Markram', 'South Africa', true, 'BAT', 200, { 2025: 'LSG', 2026: 'LSG' }],
  ['Abdul Samad', 'India', false, 'AR', 75, { 2025: 'LSG', 2026: 'LSG' }],
  ['Spencer Johnson', 'Australia', true, 'BOWL', 150, { 2025: 'KKR', 2026: 'GT', 2027: 'LSG' }],
  ['Matthew Breetzke', 'South Africa', true, 'BAT', 75, { 2025: 'LSG', 2026: 'LSG' }],
  ['Shahbaz Ahmed', 'India', false, 'AR', 75, { 2025: 'LSG', 2026: 'LSG' }],
  ['Arshin Kulkarni', 'India', false, 'AR', 30, { 2025: 'LSG', 2026: 'LSG' }],
  ['Digvesh Rathi', 'India', false, 'BOWL', 30, { 2025: 'LSG', 2026: 'LSG' }],

  // --- ADDITIONAL IPL 2025–2027 SQUAD PLAYERS (ALL 10 TEAMS) ---
  ['Vijay Shankar', 'India', false, 'AR', 50, { 2025: 'CSK' }],
  ['Shaik Rasheed', 'India', false, 'BAT', 30, { 2025: 'CSK' }],
  ['Deepak Hooda', 'India', false, 'AR', 75, { 2025: 'CSK' }],
  ['Kamlesh Nagarkoti', 'India', false, 'BOWL', 30, { 2025: 'CSK' }],
  ['Ramakrishna Ghosh', 'India', false, 'AR', 30, { 2025: 'CSK', 2026: 'CSK', 2027: 'CSK' }],
  ['Vansh Bedi', 'India', false, 'WK', 30, { 2025: 'CSK' }],
  ['Andre Siddarth', 'India', false, 'BAT', 30, { 2025: 'CSK' }],
  ['Raj Angad Bawa', 'India', false, 'AR', 30, { 2025: 'MI' }],
  ['Arjun Tendulkar', 'India', false, 'AR', 30, { 2025: 'MI' }],
  ['Bevon Jacobs', 'New Zealand', true, 'BAT', 30, { 2025: 'MI', 2026: 'PBKS' }],
  ['KL Shrijith', 'India', false, 'WK', 30, { 2025: 'MI' }],
  ['Lizaad Williams', 'South Africa', true, 'BOWL', 75, { 2025: 'MI', 2026: 'DC' }],
  ['Vignesh Puthur', 'India', false, 'BOWL', 30, { 2025: 'MI' }],
  ['S Raju', 'India', false, 'BOWL', 30, { 2025: 'MI' }],
  ['Manoj Bhandage', 'India', false, 'AR', 30, { 2025: 'RCB' }],
  ['Swastik Chikara', 'India', false, 'BAT', 30, { 2025: 'RCB', 2026: 'DC' }],
  ['Mohit Rathee', 'India', false, 'AR', 30, { 2025: 'RCB' }],
  ['Rahmanullah Gurbaz', 'Afghanistan', true, 'WK', 150, { 2025: 'KKR' }],
  ['Mayank Markande', 'India', false, 'BOWL', 50, { 2025: 'KKR' }],
  ['Adam Zampa', 'Australia', true, 'BOWL', 200, { 2025: 'SRH' }],
  ['Abhinav Manohar', 'India', false, 'BAT', 50, { 2025: 'SRH' }],
  ['Atharva Taide', 'India', false, 'BAT', 30, { 2025: 'SRH' }],
  ['Simarjeet Singh', 'India', false, 'BOWL', 50, { 2025: 'SRH' }],
  ['Fazalhaq Farooqi', 'Afghanistan', true, 'BOWL', 150, { 2025: 'RR' }],
  ['Akash Madhwal', 'India', false, 'BOWL', 50, { 2025: 'RR' }],
  ['Yudhvir Singh', 'India', false, 'AR', 30, { 2025: 'RR' }],
  ['Kunal Singh Rathore', 'India', false, 'WK', 30, { 2025: 'RR', 2026: 'RR' }],
  ['Ashok Sharma', 'India', false, 'BOWL', 30, { 2025: 'RR', 2026: 'GT' }],
  ['Kumar Kartikeya', 'India', false, 'BOWL', 30, { 2025: 'RR' }],
  ['Harry Brook', 'England', true, 'BAT', 200, { 2025: 'DC', 2026: 'DC' }],
  ['Faf du Plessis', 'South Africa', true, 'BAT', 200, { 2025: 'DC' }],
  ['Darshan Nalkande', 'India', false, 'AR', 30, { 2025: 'DC' }],
  ['Mohit Sharma', 'India', false, 'BOWL', 75, { 2025: 'DC', 2026: 'DC' }],
  ['Ajay Mandal', 'India', false, 'AR', 30, { 2025: 'DC', 2026: 'DC' }],
  ['Tripurana Vijay', 'India', false, 'AR', 30, { 2025: 'DC', 2026: 'DC', 2027: 'DC' }],
  ['Aaron Hardie', 'Australia', true, 'AR', 100, { 2025: 'PBKS' }],
  ['Vishnu Vinod', 'India', false, 'WK', 50, { 2025: 'PBKS', 2026: 'PBKS' }],
  ['Kuldeep Sen', 'India', false, 'BOWL', 50, { 2025: 'PBKS', 2026: 'RR' }],
  ['Harnoor Pannu', 'India', false, 'BAT', 30, { 2025: 'PBKS', 2026: 'PBKS' }],
  ['Pyla Avinash', 'India', false, 'BAT', 30, { 2025: 'PBKS', 2026: 'PBKS' }],
  ['Gerald Coetzee', 'South Africa', true, 'BOWL', 150, { 2025: 'GT', 2026: 'MI' }],
  ['Jayant Yadav', 'India', false, 'AR', 50, { 2025: 'GT', 2026: 'GT' }],
  ['Kulwant Khejroliya', 'India', false, 'BOWL', 30, { 2025: 'GT' }],
  ['Arshad Khan', 'India', false, 'AR', 50, { 2025: 'GT', 2026: 'GT' }],
  ['Mahipal Lomror', 'India', false, 'AR', 50, { 2025: 'GT' }],
  ['Karim Janat', 'Afghanistan', true, 'AR', 75, { 2025: 'GT' }],
  ['Dasun Shanaka', 'Sri Lanka', true, 'AR', 75, { 2025: 'GT' }],
  ['Gurnoor Brar', 'India', false, 'BOWL', 30, { 2025: 'GT', 2026: 'GT' }],
  ['Kusal Mendis', 'Sri Lanka', true, 'WK', 75, { 2025: 'GT' }],
  ['Tom Banton', 'England', true, 'WK', 100, { 2025: 'GT', 2026: 'GT' }],
  ['M Siddharth', 'India', false, 'BOWL', 30, { 2025: 'LSG', 2026: 'LSG' }],
  ['Aryan Juyal', 'India', false, 'WK', 30, { 2025: 'LSG' }],
  ['Himmat Singh', 'India', false, 'BAT', 30, { 2025: 'LSG' }],
  ['Akash Singh', 'India', false, 'BOWL', 30, { 2025: 'LSG' }],
  ['Prince Yadav', 'India', false, 'BOWL', 30, { 2025: 'LSG' }],
  ['Yuvraj Chaudhary', 'India', false, 'AR', 30, { 2025: 'LSG' }],
  ['Rajvardhan Hangargekar', 'India', false, 'AR', 30, { 2025: 'LSG' }],

  // --- POST-2025 / 2027 BREAKOUT & FUTURE PROSPECT STARS ---
  ['Cooper Connolly', 'Australia', true, 'AR', 100, { 2026: 'PBKS', 2027: 'PBKS' }, 'IPL Century Star'],
  ['Mitch Owen', 'Australia', true, 'AR', 75, { 2026: 'PBKS', 2027: 'PBKS' }],
  ['Sam Konstas', 'Australia', true, 'BAT', 75, { 2027: 'POOL' }, 'Future Draft Star'],
  ['Vikalp Tiwari', 'India', false, 'AR', 30, { 2027: 'RR' }, '17yo SMAT Star'],
  ['Samant Jakhar', 'India', false, 'AR', 30, { 2027: 'CSK' }, '₹5.2 Cr 2027 Buy'],
  ['Aaryavir Sehwag', 'India', false, 'BAT', 30, { 2027: 'POOL' }, 'U-19 Top Scorer'],
  ['Anvay Dravid', 'India', false, 'WK', 30, { 2027: 'POOL' }, 'U-19 WK-Bat'],
  ['Vihaan Malhotra', 'India', false, 'BAT', 30, { 2027: 'POOL' }, 'India U-19 Core'],
  ['Mohamed Enaan', 'India', false, 'BOWL', 30, { 2027: 'POOL' }, 'U-19 Leg-Spin'],
  ['Yash Dhull', 'India', false, 'BAT', 50, { 2025: 'POOL', 2026: 'POOL', 2027: 'POOL' }, 'U-19 WC Capt'],
  ['Tanush Kotian', 'India', false, 'AR', 50, { 2025: 'RR', 2026: 'RR', 2027: 'RR' }],
  ['Saurabh Netravalkar', 'USA', true, 'BOWL', 75, { 2025: 'POOL', 2026: 'POOL', 2027: 'POOL' }],
  ['Ben Duckett', 'England', true, 'BAT', 200, { 2025: 'POOL', 2026: 'POOL', 2027: 'POOL' }],
  ['Jamie Smith', 'England', true, 'WK', 150, { 2026: 'POOL', 2027: 'POOL' }],
  ['Gus Atkinson', 'England', true, 'BOWL', 200, { 2026: 'POOL', 2027: 'POOL' }],
  ['Matthew Short', 'Australia', true, 'AR', 150, { 2025: 'POOL', 2026: 'POOL', 2027: 'POOL' }],
  ['Josh Philippe', 'Australia', true, 'WK', 100, { 2025: 'POOL', 2026: 'POOL', 2027: 'POOL' }],
  ['Will ORourke', 'New Zealand', true, 'BOWL', 150, { 2026: 'POOL', 2027: 'POOL' }],
  ['William Sutherland', 'Australia', true, 'AR', 75, { 2026: 'POOL', 2027: 'POOL' }],
  ['Taskin Ahmed', 'Bangladesh', true, 'BOWL', 100, { 2025: 'POOL', 2026: 'POOL', 2027: 'POOL' }],
  ['Rishad Hossain', 'Bangladesh', true, 'BOWL', 75, { 2026: 'POOL', 2027: 'POOL' }],
  ['Sediqullah Atal', 'Afghanistan', true, 'BAT', 75, { 2025: 'POOL', 2026: 'POOL', 2027: 'POOL' }],
  ['Naman Tiwari', 'India', false, 'BOWL', 30, { 2026: 'POOL', 2027: 'POOL' }, 'U-19 Pacer'],
  ['Saumy Pandey', 'India', false, 'BOWL', 30, { 2026: 'POOL', 2027: 'POOL' }, 'U-19 Spinner'],
  ['Aravelly Avanish', 'India', false, 'WK', 30, { 2025: 'POOL', 2026: 'POOL', 2027: 'POOL' }],
  ['Samarth Vyas', 'India', false, 'BAT', 30, { 2025: 'POOL', 2026: 'POOL', 2027: 'POOL' }],
  ['Prashant Solanki', 'India', false, 'BOWL', 30, { 2025: 'POOL', 2026: 'POOL', 2027: 'POOL' }],
  ['Ripal Patel', 'India', false, 'AR', 30, { 2025: 'POOL', 2026: 'POOL', 2027: 'POOL' }],
  ['Hardik Raj', 'India', false, 'AR', 30, { 2026: 'POOL', 2027: 'POOL' }],
  ['Shamar Springer', 'West Indies', true, 'AR', 75, { 2026: 'POOL', 2027: 'POOL' }],
  ['Richard Gleeson', 'England', true, 'BOWL', 100, { 2027: 'PBKS' }],
  ['Sonny Baker', 'England', true, 'BOWL', 75, { 2027: 'DC' }],
  ['Nahidul Islam', 'Bangladesh', true, 'AR', 50, { 2027: 'POOL' }],

  // --- ALL-TIME IPL LEGENDS & CLASSIC STARS (2008–2024) ---
  ['Sachin Tendulkar', 'India', false, 'BAT', 200, { 2008: 'MI', 2013: 'MI' }, 'All-Time Legend'],
  ['AB de Villiers', 'South Africa', true, 'BAT', 200, { 2008: 'DC', 2011: 'RCB', 2021: 'RCB' }, 'Mr. 360 Legend'],
  ['Chris Gayle', 'West Indies', true, 'BAT', 200, { 2009: 'KKR', 2011: 'RCB', 2018: 'PBKS' }, 'Universe Boss'],
  ['Suresh Raina', 'India', false, 'BAT', 200, { 2008: 'CSK', 2021: 'CSK' }, 'Mr. IPL'],
  ['Lasith Malinga', 'Sri Lanka', true, 'BOWL', 200, { 2009: 'MI', 2019: 'MI' }, 'Yorker King'],
  ['Shane Warne', 'Australia', true, 'BOWL', 200, { 2008: 'RR', 2011: 'RR' }, 'IPL 2008 Champ'],
  ['Gautam Gambhir', 'India', false, 'BAT', 200, { 2008: 'DC', 2011: 'KKR', 2018: 'DC' }, '2× Title Capt'],
  ['Yuvraj Singh', 'India', false, 'AR', 200, { 2008: 'PBKS', 2014: 'RCB', 2019: 'MI' }, 'Sixer King'],
  ['Virender Sehwag', 'India', false, 'BAT', 200, { 2008: 'DC', 2014: 'PBKS' }, 'Legend Opener'],
  ['Adam Gilchrist', 'Australia', true, 'WK', 200, { 2008: 'SRH', 2011: 'PBKS' }, '2009 Title Capt'],
  ['Jacques Kallis', 'South Africa', true, 'AR', 200, { 2008: 'RCB', 2011: 'KKR' }, 'All-Round Legend'],
  ['Shane Watson', 'Australia', true, 'AR', 200, { 2008: 'RR', 2016: 'RCB', 2018: 'CSK' }, '2× MVP Legend'],
  ['Michael Hussey', 'Australia', true, 'BAT', 150, { 2008: 'CSK', 2014: 'MI' }, 'Mr. Cricket'],
  ['Brendon McCullum', 'New Zealand', true, 'WK', 200, { 2008: 'KKR', 2014: 'CSK', 2018: 'RCB' }, '158* Icon'],
  ['Yusuf Pathan', 'India', false, 'AR', 150, { 2008: 'RR', 2011: 'KKR', 2018: 'SRH' }, '3× IPL Winner'],
  ['Zaheer Khan', 'India', false, 'BOWL', 200, { 2008: 'RCB', 2011: 'MI', 2015: 'DC' }, 'Pace Legend'],
  ['Harbhajan Singh', 'India', false, 'BOWL', 150, { 2008: 'MI', 2018: 'CSK', 2021: 'KKR' }, '4× IPL Winner'],
  ['Dale Steyn', 'South Africa', true, 'BOWL', 200, { 2008: 'RCB', 2013: 'SRH' }, 'Steyn Gun'],
  ['Dwayne Bravo', 'West Indies', true, 'AR', 200, { 2008: 'MI', 2011: 'CSK' }, 'DJ Champion'],
  ['Kieron Pollard', 'West Indies', true, 'AR', 200, { 2010: 'MI', 2022: 'MI' }, '5× MI Legend'],
  ['Shikhar Dhawan', 'India', false, 'BAT', 200, { 2008: 'DC', 2013: 'SRH', 2022: 'PBKS' }, 'Gabbar'],
  ['Robin Uthappa', 'India', false, 'WK', 150, { 2008: 'MI', 2014: 'KKR', 2021: 'CSK' }, 'Orange Cap 14'],
  ['Ambati Rayudu', 'India', false, 'BAT', 150, { 2010: 'MI', 2018: 'CSK' }, '6× IPL Winner'],
  ['David Warner', 'Australia', true, 'BAT', 200, { 2009: 'DC', 2014: 'SRH', 2022: 'DC' }, '3× Orange Cap'],
  ['Kane Williamson', 'New Zealand', true, 'BAT', 200, { 2015: 'SRH', 2023: 'GT' }, 'Orange Cap 18'],
  ['Anil Kumble', 'India', false, 'BOWL', 200, { 2008: 'RCB', 2010: 'RCB' }, 'Jumbo Legend'],
  ['Rahul Dravid', 'India', false, 'BAT', 200, { 2008: 'RCB', 2011: 'RR' }, 'The Wall'],
  ['Sourav Ganguly', 'India', false, 'BAT', 150, { 2008: 'KKR', 2011: 'DC' }, 'Dada'],
  ['Matthew Hayden', 'Australia', true, 'BAT', 200, { 2008: 'CSK', 2010: 'CSK' }, 'Orange Cap 09'],
  ['Andrew Symonds', 'Australia', true, 'AR', 150, { 2008: 'SRH', 2011: 'MI' }, 'Power AR'],
  ['Sanath Jayasuriya', 'Sri Lanka', true, 'AR', 150, { 2008: 'MI', 2010: 'MI' }, 'Matara Marauder'],
  ['Shaun Marsh', 'Australia', true, 'BAT', 150, { 2008: 'PBKS', 2017: 'PBKS' }, 'Orange Cap 08'],
  ['Murali Vijay', 'India', false, 'BAT', 100, { 2009: 'CSK', 2015: 'PBKS' }, 'Monk Opener'],
  ['Imran Tahir', 'South Africa', true, 'BOWL', 150, { 2014: 'DC', 2018: 'CSK' }, 'Purple Cap 19'],
  ['Muttiah Muralitharan', 'Sri Lanka', true, 'BOWL', 150, { 2008: 'CSK', 2012: 'RCB' }, 'Spin Wizard'],
  ['Dinesh Karthik', 'India', false, 'WK', 200, { 2008: 'DC', 2018: 'KKR', 2022: 'RCB' }, 'Clutch Finisher'],
  ['Wriddhiman Saha', 'India', false, 'WK', 100, { 2008: 'KKR', 2014: 'PBKS', 2022: 'GT' }, 'Final Centurion'],
  ['Amit Mishra', 'India', false, 'BOWL', 100, { 2008: 'DC', 2013: 'SRH', 2023: 'LSG' }, '3× Hat-Trick'],
  ['Piyush Chawla', 'India', false, 'BOWL', 100, { 2008: 'PBKS', 2014: 'KKR', 2023: 'MI' }, 'IPL Veteran'],
  ['Umesh Yadav', 'India', false, 'BOWL', 150, { 2010: 'DC', 2014: 'KKR', 2024: 'GT' }, 'Speedster'],
  ['Ashish Nehra', 'India', false, 'BOWL', 150, { 2008: 'MI', 2014: 'CSK', 2016: 'SRH' }, 'Swing Legend'],
  ['Irfan Pathan', 'India', false, 'AR', 150, { 2008: 'PBKS', 2011: 'DC', 2016: 'CSK' }, 'Swing AR'],
  ['Chris Morris', 'South Africa', true, 'AR', 200, { 2013: 'CSK', 2016: 'DC', 2021: 'RR' }, '₹16.25Cr Star'],
  ['Shakib Al Hasan', 'Bangladesh', true, 'AR', 150, { 2011: 'KKR', 2018: 'SRH' }, 'All-Rounder'],
  ['Mitchell Johnson', 'Australia', true, 'BOWL', 200, { 2013: 'MI', 2014: 'PBKS', 2018: 'KKR' }, '2017 Hero'],
  ['Morne Morkel', 'South Africa', true, 'BOWL', 150, { 2011: 'DC', 2014: 'KKR' }, 'Purple Cap 12'],
  ['James Faulkner', 'Australia', true, 'AR', 150, { 2013: 'RR', 2016: 'GT' }, 'Death AR'],
  ['Nathan Coulter-Nile', 'Australia', true, 'BOWL', 100, { 2013: 'MI', 2017: 'KKR', 2022: 'RR' }, 'Pace Bowler'],
  ['Parthiv Patel', 'India', false, 'WK', 100, { 2008: 'CSK', 2015: 'MI', 2018: 'RCB' }, 'Wicket-Keeper'],
  ['Aaron Finch', 'Australia', true, 'BAT', 150, { 2010: 'RR', 2016: 'GT', 2020: 'RCB' }, 'Globetrotter'],
  ['Mayank Agarwal', 'India', false, 'BAT', 150, { 2011: 'RCB', 2018: 'PBKS', 2023: 'SRH' }, 'Opener'],
  ['Kevin Pietersen', 'England', true, 'BAT', 200, { 2009: 'RCB', 2012: 'DC' }, 'KP Legend'],
  ['Albie Morkel', 'South Africa', true, 'AR', 150, { 2008: 'CSK', 2014: 'RCB' }, 'CSK Icon'],
  ['RP Singh', 'India', false, 'BOWL', 100, { 2008: 'SRH', 2012: 'MI' }, 'Purple Cap 09'],
  ['Pragyan Ojha', 'India', false, 'BOWL', 100, { 2008: 'SRH', 2012: 'MI' }, 'Purple Cap 10'],
  ['Praveen Kumar', 'India', false, 'BOWL', 100, { 2008: 'RCB', 2011: 'PBKS', 2016: 'GT' }, 'Swing King'],
  ['Vinay Kumar', 'India', false, 'BOWL', 100, { 2008: 'RCB', 2015: 'MI' }, 'Davangere Exp'],
  ['Ashok Dinda', 'India', false, 'BOWL', 75, { 2008: 'KKR', 2011: 'DC' }, 'Fast Bowler'],
  ['Munaf Patel', 'India', false, 'BOWL', 100, { 2008: 'RR', 2011: 'MI' }, '2008 Champ'],
  ['Lakshmipathy Balaji', 'India', false, 'BOWL', 100, { 2008: 'CSK', 2011: 'KKR' }, 'Hat-Trick Star'],
  ['Stuart Binny', 'India', false, 'AR', 75, { 2010: 'MI', 2013: 'RR', 2016: 'RCB' }, 'All-Rounder'],
  ['Kedar Jadhav', 'India', false, 'AR', 100, { 2010: 'DC', 2018: 'CSK', 2021: 'SRH' }, 'Middle Order'],
  ['Manoj Tiwary', 'India', false, 'BAT', 75, { 2008: 'DC', 2010: 'KKR' }, 'Classic Bat'],
  ['Saurabh Tiwary', 'India', false, 'BAT', 75, { 2008: 'MI', 2011: 'RCB' }, 'Power Bat'],
  ['Mandeep Singh', 'India', false, 'BAT', 75, { 2010: 'KKR', 2015: 'RCB', 2019: 'PBKS' }, 'Utility Bat'],
  ['Murali Kartik', 'India', false, 'BOWL', 75, { 2008: 'KKR', 2012: 'RCB' }, 'Left-Arm Spin'],
  ['Mitchell McClenaghan', 'New Zealand', true, 'BOWL', 100, { 2015: 'MI', 2019: 'MI' }, 'MI Left-Armer'],
  ['JP Duminy', 'South Africa', true, 'AR', 150, { 2009: 'MI', 2014: 'DC' }, 'Clutch Bat'],
  ['Hashim Amla', 'South Africa', true, 'BAT', 200, { 2016: 'PBKS', 2017: 'PBKS' }, '2× IPL 100s'],
  ['Glenn McGrath', 'Australia', true, 'BOWL', 200, { 2008: 'DC' }, 'Pigeon Legend'],
  ['VVS Laxman', 'India', false, 'BAT', 150, { 2008: 'SRH' }, 'Very Very Special'],
  ['Brad Hogg', 'Australia', true, 'BOWL', 100, { 2012: 'RR', 2015: 'KKR' }, 'Chinaman'],
  ['Doug Bollinger', 'Australia', true, 'BOWL', 100, { 2010: 'CSK', 2012: 'CSK' }, 'CSK Title Hero'],
  ['Sohail Tanvir', 'Pakistan', true, 'BOWL', 150, { 2008: 'RR' }, 'Purple Cap 08'],
  ['Shaun Tait', 'Australia', true, 'BOWL', 150, { 2010: 'RR', 2011: 'RR' }, 'Wild Thing'],
  ['Herschelle Gibbs', 'South Africa', true, 'BAT', 150, { 2008: 'SRH', 2012: 'MI' }, '2009 Hero'],
  ['Ross Taylor', 'New Zealand', true, 'BAT', 150, { 2008: 'RCB', 2011: 'RR' }, 'Slog Sweeper'],
  ['Paul Valthaty', 'India', false, 'AR', 75, { 2009: 'RR', 2011: 'PBKS' }, '120* Icon'],
  ['Manvinder Bisla', 'India', false, 'WK', 75, { 2010: 'PBKS', 2012: 'KKR' }, '2012 Final MVP'],
  ['Swapnil Asnodkar', 'India', false, 'BAT', 50, { 2008: 'RR' }, '2008 Breakout'],
  ['Sreesanth', 'India', false, 'BOWL', 100, { 2008: 'PBKS', 2012: 'RR' }, 'Seam Bowler'],
  ['Shoaib Akhtar', 'Pakistan', true, 'BOWL', 200, { 2008: 'KKR' }, 'Rawalpindi Exp'],
  ['Brett Lee', 'Australia', true, 'BOWL', 200, { 2008: 'PBKS', 2011: 'KKR' }, 'Binga Legend'],
  ['Dirk Nannes', 'Australia', true, 'BOWL', 100, { 2009: 'DC', 2011: 'RCB' }, 'Express Pace'],
  ['Laxmi Ratan Shukla', 'India', false, 'AR', 75, { 2008: 'KKR' }, 'KKR Veteran'],
  ['Subramaniam Badrinath', 'India', false, 'BAT', 100, { 2008: 'CSK', 2013: 'CSK' }, 'CSK Mr. Dependable'],
  ['Shadab Jakati', 'India', false, 'BOWL', 50, { 2009: 'CSK', 2015: 'GT' }, 'CSK Spinner'],
  ['Sreenath Aravind', 'India', false, 'BOWL', 75, { 2011: 'RCB', 2017: 'RCB' }, 'RCB Left-Armer'],
  ['Moises Henriques', 'Australia', true, 'AR', 100, { 2013: 'RCB', 2014: 'SRH', 2021: 'PBKS' }, '2016 SRH Hero'],
  ['Lendl Simmons', 'West Indies', true, 'BAT', 150, { 2014: 'MI', 2017: 'MI' }, '2× MI Champ'],
  ['Eoin Morgan', 'England', true, 'BAT', 200, { 2011: 'KKR', 2021: 'KKR' }, '2021 Final Capt'],
  ['Angelo Mathews', 'Sri Lanka', true, 'AR', 100, { 2009: 'KKR', 2015: 'DC' }, 'Pace AR'],
  ['Kumar Sangakkara', 'Sri Lanka', true, 'WK', 200, { 2008: 'PBKS', 2011: 'SRH' }, 'Sanga Legend'],
  ['Mahela Jayawardene', 'Sri Lanka', true, 'BAT', 200, { 2008: 'PBKS', 2012: 'DC' }, 'Mahela Legend'],
  ['Tillakaratne Dilshan', 'Sri Lanka', true, 'BAT', 150, { 2008: 'DC', 2011: 'RCB' }, 'Dilscoop Icon'],
  ['Misbah-ul-Haq', 'Pakistan', true, 'BAT', 100, { 2008: 'RCB' }, '2008 Pioneer'],
  ['Shahid Afridi', 'Pakistan', true, 'AR', 150, { 2008: 'SRH' }, 'Boom Boom'],
  ['Naman Ojha', 'India', false, 'WK', 75, { 2009: 'RR', 2014: 'SRH' }, 'WK-Bat'],
  ['Rishi Dhawan', 'India', false, 'AR', 50, { 2013: 'MI', 2014: 'PBKS' }, 'Pace AR'],
  ['Dhawal Kulkarni', 'India', false, 'BOWL', 75, { 2008: 'MI', 2014: 'RR' }, 'Seam Veteran'],
  ['Varun Aaron', 'India', false, 'BOWL', 75, { 2011: 'DC', 2014: 'RCB' }, '150+ Kmph'],
  ['Siddarth Kaul', 'India', false, 'BOWL', 75, { 2016: 'SRH', 2022: 'RCB' }, 'Death Specialist'],
  ['Basil Thampi', 'India', false, 'BOWL', 50, { 2017: 'GT', 2018: 'SRH' }, 'Emerging 17'],
  ['Barinder Sran', 'India', false, 'BOWL', 50, { 2016: 'SRH', 2018: 'PBKS' }, 'Left-Arm Pace'],
  ['Cheteshwar Pujara', 'India', false, 'BAT', 50, { 2011: 'RCB', 2021: 'CSK' }, 'CSK Champ 21'],
  ['Hanuma Vihari', 'India', false, 'BAT', 75, { 2013: 'SRH', 2019: 'DC' }],
  ['Sandeep Warrier', 'India', false, 'BOWL', 50, { 2019: 'KKR', 2024: 'GT' }, 'Pace Bowler'],

  // --- EXTENDED ALL-TIME IPL ARCHIVE (2008–2024 CLASSICS & STARS) ---
  ['Manpreet Gony', 'India', false, 'BOWL', 50, { 2008: 'CSK', 2011: 'PBKS' }],
  ['Joginder Sharma', 'India', false, 'AR', 50, { 2008: 'CSK', 2011: 'CSK' }, '2007 WC Hero'],
  ['Ajit Agarkar', 'India', false, 'BOWL', 75, { 2008: 'KKR', 2011: 'DC' }],
  ['Aakash Chopra', 'India', false, 'BAT', 50, { 2008: 'KKR' }],
  ['Wasim Jaffer', 'India', false, 'BAT', 50, { 2008: 'RCB' }],
  ['Makhaya Ntini', 'South Africa', true, 'BOWL', 150, { 2008: 'CSK' }],
  ['Stephen Fleming', 'New Zealand', true, 'BAT', 150, { 2008: 'CSK' }],
  ['Jacob Oram', 'New Zealand', true, 'AR', 100, { 2008: 'CSK', 2011: 'RR' }],
  ['Scott Styris', 'New Zealand', true, 'AR', 100, { 2008: 'SRH', 2011: 'CSK' }],
  ['Chaminda Vaas', 'Sri Lanka', true, 'BOWL', 100, { 2008: 'SRH' }],
  ['Fidel Edwards', 'West Indies', true, 'BOWL', 100, { 2008: 'SRH' }],
  ['Nuwan Kulasekara', 'Sri Lanka', true, 'BOWL', 75, { 2011: 'CSK' }],
  ['Dilhara Fernando', 'Sri Lanka', true, 'BOWL', 75, { 2008: 'MI', 2011: 'MI' }],
  ['Ajantha Mendis', 'Sri Lanka', true, 'BOWL', 100, { 2008: 'KKR' }],
  ['Thisara Perera', 'Sri Lanka', true, 'AR', 100, { 2010: 'CSK', 2013: 'SRH', 2016: 'PBKS' }],
  ['Isuru Udana', 'Sri Lanka', true, 'BOWL', 75, { 2020: 'RCB' }],
  ['Mark Boucher', 'South Africa', true, 'WK', 150, { 2008: 'RCB', 2011: 'KKR' }],
  ['Graeme Smith', 'South Africa', true, 'BAT', 150, { 2008: 'RR' }],
  ['Roelof van der Merwe', 'South Africa', true, 'AR', 75, { 2009: 'RCB', 2011: 'DC' }],
  ['Wayne Parnell', 'South Africa', true, 'BOWL', 100, { 2010: 'DC', 2023: 'RCB' }],
  ['Chris Lynn', 'Australia', true, 'BAT', 200, { 2014: 'KKR', 2021: 'MI' }, 'Power Opener'],
  ['George Bailey', 'Australia', true, 'BAT', 150, { 2009: 'CSK', 2014: 'PBKS' }],
  ['Brad Hodge', 'Australia', true, 'BAT', 150, { 2008: 'KKR', 2012: 'RR', 2014: 'PBKS' }],
  ['David Hussey', 'Australia', true, 'AR', 150, { 2008: 'KKR', 2011: 'PBKS', 2014: 'CSK' }],
  ['Cameron White', 'Australia', true, 'BAT', 100, { 2008: 'RCB', 2012: 'SRH' }],
  ['Luke Wright', 'England', true, 'AR', 100, { 2012: 'DC' }],
  ['Simon Katich', 'Australia', true, 'BAT', 100, { 2008: 'PBKS' }],
  ['James Hopes', 'Australia', true, 'AR', 75, { 2008: 'PBKS', 2011: 'DC' }],
  ['Nathan Bracken', 'Australia', true, 'BOWL', 100, { 2008: 'RCB' }],
  ['Ben Hilfenhaus', 'Australia', true, 'BOWL', 100, { 2012: 'CSK' }],
  ['Ryan Harris', 'Australia', true, 'BOWL', 150, { 2009: 'SRH', 2011: 'PBKS' }],
  ['Clint McKay', 'Australia', true, 'BOWL', 75, { 2011: 'MI', 2013: 'SRH' }],
  ['Kane Richardson', 'Australia', true, 'BOWL', 150, { 2013: 'DC', 2016: 'RCB', 2021: 'RCB' }],
  ['Andrew Tye', 'Australia', true, 'BOWL', 150, { 2017: 'GT', 2018: 'PBKS' }, 'Purple Cap 18'],
  ['Billy Stanlake', 'Australia', true, 'BOWL', 75, { 2017: 'RCB', 2018: 'SRH' }],
  ['Ben Cutting', 'Australia', true, 'AR', 100, { 2016: 'SRH', 2018: 'MI' }, '2016 Final MVP'],
  ['Dan Christian', 'Australia', true, 'AR', 100, { 2011: 'SRH', 2021: 'RCB' }],
  ['Daniel Sams', 'Australia', true, 'AR', 75, { 2020: 'DC', 2022: 'MI' }],
  ['Jhye Richardson', 'Australia', true, 'BOWL', 150, { 2021: 'PBKS', 2023: 'MI' }],
  ['Riley Meredith', 'Australia', true, 'BOWL', 100, { 2021: 'PBKS', 2023: 'MI' }],
  ['Sean Abbott', 'Australia', true, 'AR', 100, { 2015: 'RCB', 2022: 'SRH' }],
  ['Ashton Turner', 'Australia', true, 'BAT', 75, { 2019: 'RR' }],
  ['Alex Hales', 'England', true, 'BAT', 150, { 2018: 'SRH', 2022: 'KKR' }],
  ['Jason Roy', 'England', true, 'BAT', 150, { 2017: 'GT', 2021: 'SRH', 2023: 'KKR' }],
  ['Jonny Bairstow', 'England', true, 'WK', 200, { 2019: 'SRH', 2022: 'PBKS' }, 'Explosive WK'],
  ['Dawid Malan', 'England', true, 'BAT', 150, { 2021: 'PBKS' }],
  ['Chris Jordan', 'England', true, 'BOWL', 150, { 2016: 'RCB', 2022: 'CSK', 2023: 'MI' }],
  ['Tymal Mills', 'England', true, 'BOWL', 100, { 2017: 'RCB', 2022: 'MI' }],
  ['Sam Billings', 'England', true, 'WK', 150, { 2016: 'DC', 2018: 'CSK', 2022: 'KKR' }],
  ['Liam Plunkett', 'England', true, 'BOWL', 100, { 2018: 'DC' }],
  ['Alex Carey', 'Australia', true, 'WK', 100, { 2020: 'DC' }],
  ['Moeen Ali', 'England', true, 'AR', 200, { 2018: 'RCB', 2021: 'CSK' }, 'CSK Title Hero'],
  ['Mark Wood', 'England', true, 'BOWL', 200, { 2018: 'CSK', 2023: 'LSG' }, 'Express 150+'],
  ['Adil Rashid', 'England', true, 'BOWL', 150, { 2021: 'PBKS', 2023: 'SRH' }],
  ['Chris Woakes', 'England', true, 'AR', 150, { 2017: 'KKR', 2018: 'RCB', 2021: 'DC' }],
  ['David Willey', 'England', true, 'AR', 150, { 2018: 'CSK', 2022: 'RCB' }],
  ['Paul Collingwood', 'England', true, 'AR', 100, { 2009: 'DC' }],
  ['Owais Shah', 'England', true, 'BAT', 75, { 2010: 'KKR', 2012: 'RR' }],
  ['Ravi Bopara', 'England', true, 'AR', 75, { 2009: 'PBKS', 2015: 'SRH' }],
  ['Dimitri Mascarenhas', 'England', true, 'AR', 75, { 2008: 'RR', 2011: 'PBKS' }],
  ['Joe Root', 'England', true, 'BAT', 150, { 2023: 'RR' }],
  ['Evin Lewis', 'West Indies', true, 'BAT', 150, { 2018: 'MI', 2021: 'RR', 2022: 'LSG' }],
  ['Carlos Brathwaite', 'West Indies', true, 'AR', 150, { 2016: 'DC', 2018: 'SRH', 2019: 'KKR' }],
  ['Dwayne Smith', 'West Indies', true, 'AR', 150, { 2012: 'MI', 2014: 'CSK', 2016: 'GT' }],
  ['Darren Sammy', 'West Indies', true, 'AR', 150, { 2013: 'SRH', 2015: 'RCB' }],
  ['Darren Bravo', 'West Indies', true, 'BAT', 100, { 2017: 'KKR' }],
  ['Marlon Samuels', 'West Indies', true, 'AR', 100, { 2012: 'DC' }],
  ['Samuel Badree', 'West Indies', true, 'BOWL', 100, { 2014: 'CSK', 2017: 'RCB' }],
  ['Oshane Thomas', 'West Indies', true, 'BOWL', 75, { 2019: 'RR' }],
  ['Alzarri Joseph', 'West Indies', true, 'BOWL', 150, { 2019: 'MI', 2022: 'GT', 2024: 'RCB' }],
  ['Fabian Allen', 'West Indies', true, 'AR', 75, { 2021: 'PBKS', 2022: 'MI' }],
  ['Kyle Mayers', 'West Indies', true, 'AR', 150, { 2023: 'LSG' }],
  ['Odean Smith', 'West Indies', true, 'AR', 100, { 2022: 'PBKS', 2023: 'GT' }],
  ['Sheldon Cottrell', 'West Indies', true, 'BOWL', 100, { 2020: 'PBKS' }],
  ['Keemo Paul', 'West Indies', true, 'AR', 75, { 2019: 'DC' }],
  ['Colin Munro', 'New Zealand', true, 'BAT', 150, { 2016: 'KKR', 2018: 'DC' }],
  ['Jimmy Neesham', 'New Zealand', true, 'AR', 100, { 2014: 'DC', 2021: 'MI', 2022: 'RR' }],
  ['Colin de Grandhomme', 'New Zealand', true, 'AR', 100, { 2017: 'KKR', 2018: 'RCB' }],
  ['Adam Milne', 'New Zealand', true, 'BOWL', 150, { 2016: 'RCB', 2021: 'MI', 2022: 'CSK' }],
  ['Corey Anderson', 'New Zealand', true, 'AR', 150, { 2014: 'MI', 2017: 'DC', 2018: 'RCB' }],
  ['Jesse Ryder', 'New Zealand', true, 'AR', 100, { 2009: 'RCB', 2013: 'DC' }],
  ['Tim Southee', 'New Zealand', true, 'BOWL', 150, { 2011: 'CSK', 2016: 'MI', 2022: 'KKR' }],
  ['Martin Guptill', 'New Zealand', true, 'BAT', 150, { 2016: 'MI', 2017: 'PBKS', 2019: 'SRH' }],
  ['Daryl Mitchell', 'New Zealand', true, 'AR', 200, { 2022: 'RR', 2024: 'CSK' }],
  ['Michael Bracewell', 'New Zealand', true, 'AR', 100, { 2023: 'RCB' }],
  ['Tamim Iqbal', 'Bangladesh', true, 'BAT', 75, { 2012: 'DC' }],
  ['Mashrafe Mortaza', 'Bangladesh', true, 'BOWL', 75, { 2009: 'KKR' }],
  ['Litton Das', 'Bangladesh', true, 'WK', 75, { 2023: 'KKR' }],
  ['Mujeeb Ur Rahman', 'Afghanistan', true, 'BOWL', 150, { 2018: 'PBKS', 2021: 'SRH' }],
  ['Mohammad Nabi', 'Afghanistan', true, 'AR', 150, { 2017: 'SRH', 2022: 'KKR', 2024: 'MI' }],
  ['Naveen-ul-Haq', 'Afghanistan', true, 'BOWL', 150, { 2023: 'LSG', 2024: 'LSG' }],
  ['Gulbadin Naib', 'Afghanistan', true, 'AR', 75, { 2024: 'DC' }],
  ['Sandeep Lamichhane', 'Nepal', true, 'BOWL', 75, { 2018: 'DC' }],
  ['Shreevats Goswami', 'India', false, 'WK', 50, { 2008: 'RCB', 2018: 'SRH' }],
  ['Unmukt Chand', 'India', false, 'BAT', 50, { 2011: 'DC', 2015: 'MI' }],
  ['Aditya Tare', 'India', false, 'WK', 50, { 2010: 'MI', 2016: 'SRH' }],
  ['Abhinav Mukund', 'India', false, 'BAT', 50, { 2008: 'CSK', 2013: 'RCB' }],
  ['Tirumalasetti Suman', 'India', false, 'BAT', 50, { 2009: 'SRH', 2011: 'MI' }],
  ['Bipul Sharma', 'India', false, 'AR', 50, { 2010: 'PBKS', 2016: 'SRH' }],
  ['Iqbal Abdulla', 'India', false, 'BOWL', 50, { 2008: 'KKR', 2015: 'RCB' }],
  ['Rajat Bhatia', 'India', false, 'AR', 50, { 2008: 'DC', 2011: 'KKR', 2014: 'RR' }],
  ['Pawan Negi', 'India', false, 'AR', 50, { 2012: 'DC', 2014: 'CSK', 2017: 'RCB' }],
  ['Murugan Ashwin', 'India', false, 'BOWL', 50, { 2017: 'DC', 2019: 'PBKS', 2022: 'MI' }],
  ['Ankit Rajpoot', 'India', false, 'BOWL', 50, { 2013: 'CSK', 2018: 'PBKS', 2020: 'RR' }],
  ['Navdeep Saini', 'India', false, 'BOWL', 75, { 2019: 'RCB', 2022: 'RR' }],
  ['Shivam Mavi', 'India', false, 'BOWL', 75, { 2018: 'KKR', 2023: 'GT' }],
  ['Chetan Sakariya', 'India', false, 'BOWL', 75, { 2021: 'RR', 2022: 'DC', 2024: 'KKR' }],
  ['Kartik Tyagi', 'India', false, 'BOWL', 75, { 2020: 'RR', 2022: 'SRH', 2024: 'GT' }],
  ['Manishankar Murasingh', 'India', false, 'AR', 30, { 2023: 'POOL' }],
  ['Jalaj Saxena', 'India', false, 'AR', 30, { 2021: 'PBKS' }],
  ['Baba Indrajith', 'India', false, 'WK', 30, { 2022: 'KKR' }],
  ['Narayan Jagadeesan', 'India', false, 'WK', 30, { 2020: 'CSK', 2023: 'KKR' }],
  ['Sheldon Jackson', 'India', false, 'WK', 30, { 2017: 'KKR', 2022: 'KKR' }],
  ['Kedar Devdhar', 'India', false, 'WK', 30, { 2011: 'SRH' }],
  ['Anmolpreet Singh', 'India', false, 'BAT', 30, { 2019: 'MI', 2023: 'SRH' }],
  ['Rohan Kadam', 'India', false, 'BAT', 30, { 2022: 'POOL' }],
  ['Pravin Dubey', 'India', false, 'BOWL', 30, { 2020: 'DC', 2025: 'PBKS' }],
  ['Lalit Yadav', 'India', false, 'AR', 50, { 2020: 'DC', 2024: 'DC' }],
  ['K Gowtham', 'India', false, 'AR', 50, { 2018: 'RR', 2022: 'LSG' }],
  ['KS Bharat', 'India', false, 'WK', 50, { 2021: 'RCB', 2024: 'KKR' }],
  ['Pankaj Singh', 'India', false, 'BOWL', 50, { 2008: 'RR', 2010: 'RCB' }],
  ['Suyash Prabhudessai', 'India', false, 'BAT', 30, { 2022: 'RCB', 2024: 'RCB' }],
  ['Sanvir Singh', 'India', false, 'AR', 30, { 2023: 'SRH', 2024: 'SRH' }],
  ['Atharva Ankolekar', 'India', false, 'AR', 30, { 2022: 'POOL' }],
  ['Karanveer Singh', 'India', false, 'BOWL', 30, { 2014: 'PBKS' }],
  ['Gurkeerat Singh Mann', 'India', false, 'AR', 50, { 2012: 'PBKS', 2019: 'RCB' }],
  ['Sachin Baby', 'India', false, 'BAT', 30, { 2013: 'RR', 2016: 'RCB', 2021: 'RCB' }],
  ['Pavan Deshpande', 'India', false, 'AR', 30, { 2020: 'RCB' }],
  ['KC Cariappa', 'India', false, 'BOWL', 30, { 2015: 'KKR', 2022: 'RR' }],
  ['Tejas Baroka', 'India', false, 'BOWL', 30, { 2017: 'GT', 2022: 'RR' }],
  ['Shams Mulani', 'India', false, 'AR', 30, { 2024: 'MI' }],
  ['Tanay Thyagarajan', 'India', false, 'AR', 30, { 2024: 'PBKS' }],
  ['Ricky Bhui', 'India', false, 'WK', 30, { 2018: 'SRH', 2024: 'DC' }],
  ['Sumit Kumar', 'India', false, 'AR', 30, { 2024: 'DC' }],
  ['Saurav Chauhan', 'India', false, 'BAT', 30, { 2024: 'RCB' }],
  ['Avanish Rao Aravelly', 'India', false, 'WK', 30, { 2024: 'CSK' }],
  ['Sakib Hussain', 'India', false, 'BOWL', 30, { 2024: 'KKR' }],
  ['Vidwath Kaverappa', 'India', false, 'BOWL', 30, { 2024: 'PBKS' }],
  ['Rajan Kumar', 'India', false, 'BOWL', 30, { 2024: 'RCB' }],
  ['Ashwin Hebbar', 'India', false, 'BAT', 30, { 2022: 'DC' }],
  ['Chama Milind', 'India', false, 'BOWL', 30, { 2022: 'RCB' }],
  ['Akashdeep Nath', 'India', false, 'AR', 30, { 2016: 'GT', 2019: 'RCB' }],
  ['Aditya Sarwate', 'India', false, 'AR', 30, { 2022: 'POOL' }],
  ['Kuldip Yadav', 'India', false, 'BOWL', 30, { 2021: 'RR' }],
  ['R Sanjay Yadav', 'India', false, 'AR', 30, { 2022: 'MI' }],
  ['Siddhesh Lad', 'India', false, 'BAT', 30, { 2019: 'MI', 2020: 'KKR' }],
  ['Baltej Singh', 'India', false, 'BOWL', 30, { 2022: 'PBKS' }],
  ['Ishan Porel', 'India', false, 'BOWL', 30, { 2021: 'PBKS' }],
  ['Ansh Patel', 'India', false, 'AR', 30, { 2022: 'PBKS' }],
  ['Writtick Chatterjee', 'India', false, 'AR', 30, { 2022: 'PBKS' }],

  // --- EXPANDED IPL & GLOBAL T20 ARCHIVE (155+ MORE UNIQUE PLAYERS) ---
  ['Steve Smith', 'Australia', true, 'BAT', 200, { 2012: 'DC', 2018: 'RR', 2021: 'DC' }, 'Former RR Capt'],
  ['Rilee Rossouw', 'South Africa', true, 'BAT', 150, { 2014: 'RCB', 2023: 'DC', 2024: 'PBKS' }, 'Power Left-Hand'],
  ['Sikandar Raza', 'Zimbabwe', true, 'AR', 100, { 2023: 'PBKS', 2024: 'PBKS' }, 'Match-Winner'],
  ['Bhanuka Rajapaksa', 'Sri Lanka', true, 'BAT', 100, { 2022: 'PBKS', 2023: 'PBKS' }],
  ['Josh Little', 'Ireland', true, 'BOWL', 150, { 2023: 'GT', 2024: 'GT' }, 'Left-Arm Pace'],
  ['Mohammad Kaif', 'India', false, 'BAT', 75, { 2008: 'RR', 2011: 'RCB' }, '2008 Champ'],
  ['Venugopal Rao', 'India', false, 'BAT', 50, { 2008: 'SRH', 2011: 'DC' }],
  ['Mithun Manhas', 'India', false, 'AR', 50, { 2008: 'DC', 2014: 'CSK' }],
  ['Abhishek Nayar', 'India', false, 'AR', 50, { 2008: 'MI', 2014: 'RR' }],
  ['Manan Vohra', 'India', false, 'BAT', 50, { 2013: 'PBKS', 2022: 'LSG' }],
  ['Priyam Garg', 'India', false, 'BAT', 50, { 2020: 'SRH', 2023: 'DC' }],
  ['Virat Singh', 'India', false, 'BAT', 30, { 2020: 'SRH', 2021: 'SRH' }],
  ['Mayank Dagar', 'India', false, 'AR', 50, { 2023: 'SRH', 2024: 'RCB' }],
  ['Saurabh Kumar', 'India', false, 'AR', 30, { 2022: 'PBKS', 2024: 'SRH' }],
  ['Prerak Mankad', 'India', false, 'AR', 30, { 2022: 'PBKS', 2023: 'LSG' }],
  ['Vivrant Sharma', 'India', false, 'AR', 50, { 2023: 'SRH' }],
  ['Raghav Goyal', 'India', false, 'BOWL', 30, { 2023: 'MI' }],
  ['Himanshu Sharma', 'India', false, 'BOWL', 30, { 2023: 'RCB', 2024: 'RCB' }],
  ['Avinash Singh', 'India', false, 'BOWL', 30, { 2023: 'RCB' }],
  ['Ramesh Powar', 'India', false, 'BOWL', 50, { 2008: 'PBKS', 2012: 'PBKS' }],
  ['Hemang Badani', 'India', false, 'BAT', 50, { 2010: 'CSK' }],
  ['Yogesh Nagar', 'India', false, 'AR', 30, { 2009: 'DC' }],
  ['Mohnish Mishra', 'India', false, 'BAT', 30, { 2010: 'SRH' }],
  ['Sumit Narwal', 'India', false, 'AR', 30, { 2010: 'RR', 2011: 'KKR' }],
  ['Pinal Shah', 'India', false, 'WK', 30, { 2008: 'MI', 2011: 'RR' }],
  ['Sunny Sohal', 'India', false, 'BAT', 30, { 2008: 'PBKS', 2011: 'SRH' }],
  ['Tanmay Srivastava', 'India', false, 'BAT', 30, { 2008: 'PBKS' }],
  ['VRV Singh', 'India', false, 'BOWL', 50, { 2008: 'PBKS' }],
  ['Vikramjeet Malik', 'India', false, 'BOWL', 30, { 2009: 'PBKS', 2013: 'RR' }],
  ['Nikhil Naik', 'India', false, 'WK', 30, { 2015: 'PBKS', 2019: 'KKR' }],
  ['Paras Dogra', 'India', false, 'BAT', 30, { 2010: 'RR', 2012: 'PBKS' }],
  ['Pradeep Sangwan', 'India', false, 'BOWL', 50, { 2008: 'DC', 2018: 'MI', 2022: 'GT' }],
  ['Abu Nechim', 'India', false, 'BOWL', 30, { 2010: 'MI', 2014: 'RCB' }],
  ['Parvinder Awana', 'India', false, 'BOWL', 50, { 2012: 'PBKS', 2014: 'PBKS' }],
  ['Pawan Suyal', 'India', false, 'BOWL', 30, { 2012: 'MI', 2016: 'DC' }],
  ['Anureet Singh', 'India', false, 'BOWL', 30, { 2014: 'PBKS', 2018: 'RR' }],
  ['Siddharth Trivedi', 'India', false, 'BOWL', 50, { 2008: 'RR', 2013: 'RR' }],
  ['Kamran Khan', 'India', false, 'BOWL', 50, { 2009: 'RR', 2011: 'DC' }],
  ['Amit Singh', 'India', false, 'BOWL', 50, { 2009: 'RR', 2012: 'RR' }],
  ['Sudeep Tyagi', 'India', false, 'BOWL', 30, { 2009: 'CSK', 2011: 'SRH' }],
  ['Yo Mahesh', 'India', false, 'BOWL', 30, { 2008: 'DC', 2011: 'CSK' }],
  ['Anirudha Srikkanth', 'India', false, 'BAT', 30, { 2008: 'CSK', 2014: 'SRH' }],
  ['Abhimanyu Mithun', 'India', false, 'BOWL', 50, { 2010: 'RCB', 2016: 'SRH' }],
  ['Bharat Chipli', 'India', false, 'BAT', 30, { 2008: 'RCB', 2011: 'SRH' }],
  ['CM Gautam', 'India', false, 'WK', 30, { 2011: 'DC', 2014: 'MI' }],
  ['Ankeet Chavan', 'India', false, 'BOWL', 30, { 2011: 'RR' }],
  ['Rohan Banerjee', 'India', false, 'BAT', 30, { 2008: 'KKR' }],
  ['Debabrata Das', 'India', false, 'BAT', 30, { 2008: 'KKR', 2012: 'KKR' }],
  ['Manprit Juneja', 'India', false, 'BAT', 30, { 2013: 'DC', 2014: 'SRH' }],
  ['Shrikant Wagh', 'India', false, 'AR', 30, { 2010: 'RR' }],
  ['Raiphi Gomez', 'India', false, 'AR', 30, { 2010: 'RR' }],
  ['Prashant Chopra', 'India', false, 'BAT', 30, { 2018: 'RR' }],
  ['Shubham Ranjane', 'India', false, 'AR', 30, { 2019: 'RR' }],
  ['Nathu Singh', 'India', false, 'BOWL', 30, { 2017: 'GT', 2019: 'DC' }],
  ['Himanshu Rana', 'India', false, 'BAT', 30, { 2022: 'POOL' }],
  ['Ishan Jaggi', 'India', false, 'BAT', 30, { 2017: 'KKR' }],
  ['Chirag Suri', 'UAE', true, 'BAT', 30, { 2017: 'GT' }],
  ['Tabraiz Shamsi', 'South Africa', true, 'BOWL', 100, { 2016: 'RCB' }, 'Wrist Spin'],
  ['Keshav Maharaj', 'South Africa', true, 'BOWL', 75, { 2024: 'RR' }],
  ['Rassie van der Dussen', 'South Africa', true, 'BAT', 150, { 2022: 'RR' }],
  ['Temba Bavuma', 'South Africa', true, 'BAT', 100, { 2023: 'POOL' }],
  ['Farhaan Behardien', 'South Africa', true, 'AR', 75, { 2016: 'PBKS' }],
  ['Yusuf Abdulla', 'South Africa', true, 'BOWL', 75, { 2009: 'PBKS' }],
  ['Alfonso Thomas', 'South Africa', true, 'BOWL', 50, { 2011: 'DC' }],
  ['Tyron Henderson', 'South Africa', true, 'AR', 50, { 2009: 'RR' }],
  ['Junior Dala', 'South Africa', true, 'BOWL', 50, { 2018: 'DC' }],
  ['Jason Behrendorff', 'Australia', true, 'BOWL', 150, { 2019: 'MI', 2023: 'MI' }],
  ['Ben Laughlin', 'Australia', true, 'BOWL', 75, { 2013: 'CSK', 2018: 'RR' }],
  ['Andrew McDonald', 'Australia', true, 'AR', 75, { 2009: 'DC', 2012: 'RCB' }],
  ['Ryan ten Doeschate', 'Netherlands', true, 'AR', 100, { 2011: 'KKR', 2015: 'KKR' }, '2× KKR Champ'],
  ['Ben Dunk', 'Australia', true, 'WK', 75, { 2014: 'MI' }],
  ['Tom Cooper', 'Netherlands', true, 'BAT', 50, { 2014: 'RR' }],
  ['Chris Green', 'Australia', true, 'AR', 75, { 2020: 'KKR' }],
  ['Matthew Wade', 'Australia', true, 'WK', 150, { 2011: 'DC', 2022: 'GT', 2024: 'GT' }],
  ['Brad Haddin', 'Australia', true, 'WK', 100, { 2011: 'KKR' }],
  ['Tim Paine', 'Australia', true, 'WK', 75, { 2011: 'DC' }],
  ['Nathan Lyon', 'Australia', true, 'BOWL', 100, { 2024: 'POOL' }],
  ['Usman Khawaja', 'Australia', true, 'BAT', 150, { 2016: 'DC' }],
  ['Marnus Labuschagne', 'Australia', true, 'BAT', 150, { 2024: 'POOL' }],
  ['Ashton Agar', 'Australia', true, 'AR', 100, { 2024: 'POOL' }],
  ['Ben McDermott', 'Australia', true, 'WK', 75, { 2023: 'POOL' }],
  ['Tanveer Sangha', 'Australia', true, 'BOWL', 75, { 2024: 'POOL' }],
  ['Ben Dwarshuis', 'Australia', true, 'BOWL', 75, { 2018: 'PBKS', 2021: 'DC' }],
  ['Scott Boland', 'Australia', true, 'BOWL', 100, { 2016: 'DC' }],
  ['Wes Agar', 'Australia', true, 'BOWL', 50, { 2023: 'POOL' }],
  ['D Arcy Short', 'Australia', true, 'AR', 100, { 2018: 'RR' }],
  ['Nic Maddinson', 'Australia', true, 'BAT', 50, { 2014: 'RCB' }],
  ['Peter Handscomb', 'Australia', true, 'WK', 75, { 2016: 'DC' }],
  ['Aiden Blizzard', 'Australia', true, 'BAT', 50, { 2011: 'MI' }],
  ['Luke Pomersbach', 'Australia', true, 'BAT', 50, { 2008: 'PBKS', 2013: 'RCB' }],
  ['Michael Klinger', 'Australia', true, 'BAT', 50, { 2011: 'DC' }],
  ['Rob Quiney', 'Australia', true, 'BAT', 50, { 2009: 'RR' }],
  ['Luke Ronchi', 'New Zealand', true, 'WK', 100, { 2008: 'MI' }],
  ['Ish Sodhi', 'New Zealand', true, 'BOWL', 100, { 2018: 'RR', 2019: 'RR' }],
  ['Mark Chapman', 'New Zealand', true, 'BAT', 75, { 2024: 'POOL' }],
  ['Blair Tickner', 'New Zealand', true, 'BOWL', 50, { 2023: 'POOL' }],
  ['James Franklin', 'New Zealand', true, 'AR', 75, { 2011: 'MI', 2012: 'MI' }],
  ['Nathan McCullum', 'New Zealand', true, 'AR', 50, { 2011: 'DC', 2013: 'SRH' }],
  ['Grant Elliott', 'New Zealand', true, 'AR', 75, { 2016: 'POOL' }],
  ['Doug Bracewell', 'New Zealand', true, 'AR', 50, { 2012: 'DC' }],
  ['Scott Kuggeleijn', 'New Zealand', true, 'AR', 50, { 2019: 'CSK' }],
  ['Craig Kieswetter', 'England', true, 'WK', 75, { 2011: 'POOL' }],
  ['Michael Lumb', 'England', true, 'BAT', 75, { 2010: 'RR', 2011: 'MI' }],
  ['Samit Patel', 'England', true, 'AR', 50, { 2012: 'POOL' }],
  ['Steven Finn', 'England', true, 'BOWL', 75, { 2013: 'POOL' }],
  ['Olly Stone', 'England', true, 'BOWL', 75, { 2023: 'POOL' }],
  ['Harry Gurney', 'England', true, 'BOWL', 75, { 2019: 'KKR' }],
  ['George Garton', 'England', true, 'BOWL', 50, { 2021: 'RCB' }],
  ['Dan Mousley', 'England', true, 'AR', 50, { 2024: 'POOL' }],
  ['Rehan Ahmed', 'England', true, 'AR', 75, { 2024: 'POOL' }],
  ['Saqib Mahmood', 'England', true, 'BOWL', 75, { 2024: 'POOL' }],
  ['Laurie Evans', 'England', true, 'BAT', 50, { 2023: 'POOL' }],
  ['Will Smeed', 'England', true, 'BAT', 50, { 2023: 'POOL' }],
  ['Craig Overton', 'England', true, 'AR', 75, { 2023: 'POOL' }],
  ['Ollie Pope', 'England', true, 'WK', 100, { 2024: 'POOL' }],
  ['Andre Fletcher', 'West Indies', true, 'WK', 75, { 2022: 'POOL' }],
  ['Kevon Cooper', 'West Indies', true, 'AR', 75, { 2012: 'RR', 2014: 'RR' }],
  ['Denesh Ramdin', 'West Indies', true, 'WK', 50, { 2013: 'POOL' }],
  ['Jerome Taylor', 'West Indies', true, 'BOWL', 50, { 2011: 'PBKS' }],
  ['Ravi Rampaul', 'West Indies', true, 'BOWL', 75, { 2013: 'RCB', 2014: 'RCB' }],
  ['Krishmar Santokie', 'West Indies', true, 'BOWL', 50, { 2014: 'MI' }],
  ['Kemar Roach', 'West Indies', true, 'BOWL', 75, { 2010: 'SRH' }],
  ['Dominic Drakes', 'West Indies', true, 'AR', 50, { 2021: 'CSK', 2022: 'GT' }],
  ['Roston Chase', 'West Indies', true, 'AR', 75, { 2023: 'POOL' }],
  ['Brandon King', 'West Indies', true, 'BAT', 75, { 2024: 'POOL' }],
  ['Johnson Charles', 'West Indies', true, 'WK', 75, { 2023: 'POOL' }],
  ['David Wiese', 'Namibia', true, 'AR', 100, { 2015: 'RCB', 2023: 'KKR' }],
  ['Paul Stirling', 'Ireland', true, 'BAT', 75, { 2022: 'POOL' }],
  ['Blessing Muzarabani', 'Zimbabwe', true, 'BOWL', 75, { 2022: 'LSG' }],
  ['Ryan Burl', 'Zimbabwe', true, 'AR', 50, { 2023: 'POOL' }],
  ['Brendan Taylor', 'Zimbabwe', true, 'WK', 75, { 2014: 'SRH' }],
  ['Sean Williams', 'Zimbabwe', true, 'AR', 50, { 2023: 'POOL' }],
  ['Mohammad Shahzad', 'Afghanistan', true, 'WK', 75, { 2022: 'POOL' }],
  ['Zahir Khan', 'Afghanistan', true, 'BOWL', 50, { 2018: 'RR' }],
  ['Hamid Hassan', 'Afghanistan', true, 'BOWL', 50, { 2018: 'POOL' }],
  ['Pathum Nissanka', 'Sri Lanka', true, 'BAT', 100, { 2024: 'POOL' }],
  ['Charith Asalanka', 'Sri Lanka', true, 'BAT', 75, { 2024: 'POOL' }],
  ['Kusal Perera', 'Sri Lanka', true, 'WK', 100, { 2013: 'RR' }],
  ['Avishka Fernando', 'Sri Lanka', true, 'BAT', 75, { 2023: 'POOL' }],
  ['Lahiru Kumara', 'Sri Lanka', true, 'BOWL', 75, { 2022: 'POOL' }],
  ['Akila Dananjaya', 'Sri Lanka', true, 'BOWL', 50, { 2018: 'MI' }],
  ['Dilshan Madushanka', 'Sri Lanka', true, 'BOWL', 150, { 2024: 'MI' }],
  ['Vijayakanth Viyaskanth', 'Sri Lanka', true, 'BOWL', 50, { 2024: 'SRH' }],
  ['Dunith Wellalage', 'Sri Lanka', true, 'AR', 75, { 2024: 'POOL' }],
  ['Chamika Karunaratne', 'Sri Lanka', true, 'AR', 50, { 2022: 'KKR' }],
  ['Soumya Sarkar', 'Bangladesh', true, 'AR', 50, { 2023: 'POOL' }],
  ['Mehidy Hasan Miraz', 'Bangladesh', true, 'AR', 100, { 2024: 'POOL' }],
  ['Shoriful Islam', 'Bangladesh', true, 'BOWL', 75, { 2024: 'POOL' }],
  ['Mahmudullah', 'Bangladesh', true, 'AR', 75, { 2022: 'POOL' }],
  ['Mushfiqur Rahim', 'Bangladesh', true, 'WK', 75, { 2022: 'POOL' }],
  ['Nasum Ahmed', 'Bangladesh', true, 'BOWL', 50, { 2023: 'POOL' }],
];

// Auto-cached real player face portraits from Wikipedia/Wikimedia (3-stage smart loader!)
const PHOTO_CACHE_KEY = 'versus_ipl_photo_cache_v2';
const CUSTOM_PHOTO_KEY = 'versus_ipl_custom_photos_v1';
let playerPhotoCache = {};
let customPhotoOverrides = {};
try { playerPhotoCache = JSON.parse(localStorage.getItem(PHOTO_CACHE_KEY)) || {}; } catch (_) {}
try { customPhotoOverrides = JSON.parse(localStorage.getItem(CUSTOM_PHOTO_KEY)) || {}; } catch (_) {}
const photoPending = new Set();
const photoFetchQueue = [];
let photoActiveCount = 0;
const PHOTO_MAX_CONCURRENT = 4;

function savePhotoCache() {
  try { localStorage.setItem(PHOTO_CACHE_KEY, JSON.stringify(playerPhotoCache)); } catch (_) {}
}
function saveCustomPhotos() {
  try { localStorage.setItem(CUSTOM_PHOTO_KEY, JSON.stringify(customPhotoOverrides)); } catch (_) {}
}
function getResolvedPhotoUrl(player) {
  if (!player) return '';
  return customPhotoOverrides[player.id] || customPhotoOverrides[player.name] || player.photoUrl || playerPhotoCache[player.name] || '';
}

// Explicit Wikipedia article titles for ambiguous player names
const WIKI_TITLE_OVERRIDES = {
  'Phil Salt': 'Phil_Salt_(cricketer)',
  'KL Rahul': 'KL_Rahul',
  'T Natarajan': 'T._Natarajan',
  'R Sai Kishore': 'R._Sai_Kishore',
  'Rasikh Dar': 'Rasikh_Salam',
  'MS Dhoni': 'MS_Dhoni',
  'Suryakumar Yadav': 'Suryakumar_Yadav',
  'AB de Villiers': 'AB_de_Villiers',
  'Ravi Bishnoi': 'Ravi_Bishnoi_(cricketer)',
  'Shahrukh Khan': 'Shahrukh_Khan_(cricketer)',
  'Akash Deep': 'Akash_Deep_(cricketer)',
  'Prabhsimran Singh': 'Prabhsimran_Singh',
  'M Siddharth': 'Manimaran_Siddharth',
  'S Raju': 'Satyanarayana_Raju',
  'Rohit Sharma': 'Rohit_Sharma',
  'David Miller': 'David_Miller_(South_African_cricketer)',
  'Tom Curran': 'Tom_Curran_(cricketer)',
  'Tim David': 'Tim_David',
  'Sam Curran': 'Sam_Curran',
  'Will Jacks': 'Will_Jacks',
  'Rahul Chahar': 'Rahul_Chahar',
  'Deepak Chahar': 'Deepak_Chahar',
  'Harry Brook': 'Harry_Brook',
  'Ben Stokes': 'Ben_Stokes',
  'Josh Hazlewood': 'Josh_Hazlewood',
  'Will ORourke': 'William_O%27Rourke_(cricketer)',
  'Cooper Connolly': 'Cooper_Connolly',
  'Sam Konstas': 'Sam_Konstas',
  'Ben Duckett': 'Ben_Duckett',
  'Jamie Smith': 'Jamie_Smith_(cricketer)',
  'Gus Atkinson': 'Gus_Atkinson',
  'Matthew Short': 'Matthew_Short',
  'Josh Philippe': 'Josh_Philippe',
  'Saurabh Netravalkar': 'Saurabh_Netravalkar',
  'Taskin Ahmed': 'Taskin_Ahmed',
  'Rishad Hossain': 'Rishad_Hossain',
  'Yash Dhull': 'Yash_Dhull',
  'Tanush Kotian': 'Tanush_Kotian',
  'Uday Saharan': 'Uday_Saharan',
  'Mitch Owen': 'Mitchell_Owen',
  'Sediqullah Atal': 'Sediqullah_Atal',
  'Richard Gleeson': 'Richard_Gleeson',
  'Chris Gayle': 'Chris_Gayle',
};

function isCricketSummary(data) {
  if (!data?.thumbnail?.source) return false;
  const desc = `${data?.description || ''} ${data?.extract || ''}`.toLowerCase();
  return desc.includes('cricket') || desc.includes('bowler') || desc.includes('batsman') || desc.includes('batter') || desc.includes('ipl') || desc.includes('wicket');
}

function applyLivePhotoUrl(playerName, finalUrl) {
  if (!finalUrl) return;
  document.querySelectorAll(`[data-player-photo="${CSS.escape(playerName)}"]`).forEach(el => {
    const existing = el.querySelector('img');
    if (existing) {
      existing.src = finalUrl;
    } else {
      const img = document.createElement('img');
      img.src = finalUrl;
      img.alt = playerName;
      img.onerror = () => img.remove();
      el.prepend(img);
    }
  });
}

async function resolveWikiPhotoUrl(playerName) {
  const override = WIKI_TITLE_OVERRIDES[playerName];
  const candidates = [];
  if (override) candidates.push(decodeURIComponent(override));
  candidates.push(playerName.replace(/\s+/g, '_'));
  if (!candidates.some(c => c.includes('(cricketer)'))) {
    candidates.push(`${playerName.replace(/\s+/g, '_')}_(cricketer)`);
  }

  // Stages 1 & 2: Direct summary lookup (exact name, then _(cricketer))
  for (const title of candidates) {
    try {
      const r = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
      if (!r.ok) continue;
      const data = await r.json();
      if (isCricketSummary(data)) return data.thumbnail.source;
    } catch (_) {}
  }

  // Stage 3: Wikipedia Action API Search with pageimages thumbnail (catches alternate spellings / middle names!)
  try {
    const q = `${playerName} cricketer`;
    const api = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=3&prop=pageimages|description&pithumbsize=320&format=json&origin=*`;
    const r = await fetch(api);
    if (r.ok) {
      const data = await r.json();
      const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 99) - (b.index || 99));
      for (const p of pages) {
        const d = `${p.title || ''} ${p.description || ''}`.toLowerCase();
        if (p?.thumbnail?.source && (d.includes('cricket') || d.includes('ipl') || d.includes('bowler') || d.includes('bat'))) {
          return p.thumbnail.source;
        }
      }
    }
  } catch (_) {}
  return '';
}

function drainPhotoQueue() {
  while (photoActiveCount < PHOTO_MAX_CONCURRENT && photoFetchQueue.length > 0) {
    const job = photoFetchQueue.shift();
    if (!job) continue;
    photoActiveCount++;
    resolveWikiPhotoUrl(job.player.name)
      .then(finalUrl => {
        playerPhotoCache[job.player.name] = finalUrl || '';
        savePhotoCache();
        if (finalUrl) {
          applyLivePhotoUrl(job.player.name, finalUrl);
          job.callbacks.forEach(cb => { try { cb(finalUrl); } catch (_) {} });
        }
      })
      .catch(() => {})
      .finally(() => {
        photoPending.delete(job.player.name);
        photoActiveCount--;
        drainPhotoQueue();
      });
  }
}

function fetchRealPlayerPhoto(player, onLoaded, priority = false) {
  if (!player) return;
  const direct = getResolvedPhotoUrl(player);
  if (direct) {
    if (onLoaded) onLoaded(direct);
    return;
  }
  const cached = playerPhotoCache[player.name];
  if (cached !== undefined) {
    if (cached && onLoaded) onLoaded(cached);
    return;
  }
  if (!navigator.onLine) return;
  const existing = photoFetchQueue.find(j => j.player.name === player.name);
  if (existing) {
    if (onLoaded) existing.callbacks.push(onLoaded);
    return;
  }
  if (photoPending.has(player.name)) return;
  photoPending.add(player.name);
  const job = { player, callbacks: onLoaded ? [onLoaded] : [] };
  if (priority) photoFetchQueue.unshift(job);
  else photoFetchQueue.push(job);
  drainPhotoQueue();
}

function preloadUpcomingPhotos(queueIds, startIdx, count = 8) {
  if (!Array.isArray(queueIds) || typeof getPlayerById !== 'function') return;
  for (let i = startIdx; i < Math.min(queueIds.length, startIdx + count); i++) {
    const p = getPlayerById(queueIds[i]);
    if (p) fetchRealPlayerPhoto(p, null, i === startIdx);
  }
}

// Broadcast-style studio photoshoot portrait card + seamless real face photo auto-loader!
function getPlayerAvatarHtml(player, teamCode, size = 64) {
  const cleanCode = String(teamCode || 'CSK').split(' ')[0];
  const t = IPL_TEAMS.find(x => x.code === cleanCode) || IPL_TEAMS[0];
  const init = player.name.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const roleGlyph = { BAT: '🏏', BOWL: '🔥', AR: '⚡', WK: '🧤' }[player.role] || '🏏';
  const liveUrl = getResolvedPhotoUrl(player);
  if (!liveUrl && playerPhotoCache[player.name] === undefined) {
    fetchRealPlayerPhoto(player, null, size >= 54);
  }
  const safeName = player.name.replace(/"/g, '&quot;');
  const studioStyle = `width:${size}px;height:${size}px;background:radial-gradient(circle at 50% 25%, ${t.primary}cc 0%, ${t.dark} 72%, #07090d 100%);border-color:${t.secondary};`;
  if (liveUrl) {
    return `<div class="player-photo-frame studio-card" data-player-photo="${safeName}" style="${studioStyle}">
      <img src="${liveUrl}" alt="${safeName}" onerror="this.remove();" />
      <span class="avatar-init-fallback">${init}</span>
      <span class="avatar-role-badge">${roleGlyph}</span>
    </div>`;
  }
  return `<div class="player-photo-frame studio-card" data-player-photo="${safeName}" style="${studioStyle}">
    <svg class="jersey-silhouette" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
      <circle cx="32" cy="21" r="10.5" fill="rgba(255,255,255,0.28)"/>
      <path d="M12 62c1-14 9.5-22 20-22s19 8 20 22H12z" fill="rgba(255,255,255,0.24)"/>
      <path d="M23 41l9 7 9-7" fill="none" stroke="${t.secondary}" stroke-width="2.5"/>
    </svg>
    <span class="avatar-init-overlay" style="color:${t.text};text-shadow:0 1px 4px rgba(0,0,0,0.45);">${init}</span>
    <span class="avatar-role-badge">${roleGlyph}</span>
  </div>`;
}

// Uncapped players set across IPL 2025–2027 pool
const UNCAPPED_SET = new Set([
  'Ayush Mhatre', 'Urvil Patel', 'Anshul Kamboj', 'Mukesh Choudhary', 'Gurjapneet Singh',
  'Kartik Sharma', 'Prashant Veer', 'Naman Dhir', 'Robin Minz', 'Ashwani Kumar',
  'Suyash Sharma', 'Rasikh Dar', 'Swapnil Singh', 'Vicky Ostwal', 'Abhinandan Singh',
  'Manvanth Kumar', 'Kanishk Chouhan', 'Shahrukh Khan', 'Vaibhav Arora', 'Angkrish Raghuvanshi',
  'Anukul Roy', 'Ramandeep Singh', 'Bailapudi Yeswanth', 'Aniket Verma', 'Zeeshan Ansari',
  'Harsh Dubey', 'Vaibhav Suryavanshi', 'Shubham Dubey', 'Ashutosh Sharma', 'Sameer Rizvi',
  'Vipraj Nigam', 'Priyansh Arya', 'Harpreet Brar', 'Vijaykumar Vyshak', 'Yash Thakur',
  'Musheer Khan', 'Suryansh Shedge', 'Prabhsimran Singh', 'Shashank Singh', 'Anuj Rawat',
  'Kumar Kushagra', 'Nishant Sindhu', 'Manav Suthar', 'Mohsin Khan', 'Ayush Badoni',
  'Siddharth Joon', 'Uday Saharan', 'Abdul Samad', 'Arshin Kulkarni', 'Digvesh Rathi',
  'Abishek Porel', 'Lhuan-dre Pretorius', 'Kwena Maphaka', 'Allah Ghazanfar',
  'Shaik Rasheed', 'Kamlesh Nagarkoti', 'Ramakrishna Ghosh', 'Vansh Bedi', 'Andre Siddarth',
  'Raj Angad Bawa', 'Arjun Tendulkar', 'Bevon Jacobs', 'KL Shrijith', 'Vignesh Puthur',
  'S Raju', 'Manoj Bhandage', 'Swastik Chikara', 'Mohit Rathee', 'Abhinav Manohar',
  'Atharva Taide', 'Simarjeet Singh', 'Akash Madhwal', 'Yudhvir Singh', 'Kunal Singh Rathore',
  'Ashok Sharma', 'Kumar Kartikeya', 'Darshan Nalkande', 'Ajay Mandal', 'Tripurana Vijay',
  'Vishnu Vinod', 'Harnoor Pannu', 'Pyla Avinash', 'Kulwant Khejroliya', 'Arshad Khan',
  'Mahipal Lomror', 'Gurnoor Brar', 'M Siddharth', 'Aryan Juyal', 'Himmat Singh',
  'Akash Singh', 'Prince Yadav', 'Yuvraj Chaudhary', 'Rajvardhan Hangargekar',
]);

function buildInitialPlayers() {
  return RAW_PLAYERS.map((row, idx) => {
    const [name, country, isOverseas, role, basePriceL, seasonTeams, note, photoUrl] = row;
    const isCapped = !UNCAPPED_SET.has(name);
    return {
      id: `p_${idx + 1}`,
      name,
      country,
      isOverseas,
      isCapped,
      role,
      basePriceL,
      seasonTeams,
      seasons: Object.keys(seasonTeams).map(Number).sort(),
      note: note || '',
      photoUrl: photoUrl || '',
      stats: computeStats(name, role),
      isCustom: false,
    };
  });
}

const DEFAULT_PLAYERS = buildInitialPlayers();
