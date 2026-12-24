export type AdTheme =
  | 'kinfield' | 'morrow' | 'form-field' | 'goodside' | 'roam'
  | 'common-hours' | 'sunroom' | 'moss' | 'saturday' | 'lune'
  | 'terra' | 'elsewhere' | 'fieldnote' | 'good-form' | 'pollen'
  | 'sunday' | 'current' | 'brightland' | 'north-pine' | 'mellow'
  | 'kin-studio' | 'daybreak' | 'wilder' | 'small-hours' | 'kindred'
  | 'open-house' | 'blue-hour' | 'good-ritual' | 'slowmade' | 'new-leaf';

export type Advertisement = {
  id: string;
  companyName: string;
  tagline: string;
  initials: string;
  voteCount: number;
  theme: AdTheme;
  launchRank: number;
  launchVotes: number;
  launchSource: 'Product Hunt';
  launchSnapshotDate?: string;
  imageUrl?: string;
};

// Snapshot of Product Hunt's Top Products Launching Today, captured 2026-12-23.
// Product Hunt launch points remain source metadata. BannerSquare votes are
// stored separately and start at zero for every listing.
const launchProducts: Advertisement[] = [
  { id: 'shop-honestly', companyName: 'Shop Honestly', tagline: 'Honest reviews from social media, right where you shop', initials: 'S', voteCount: 0, theme: 'kinfield', launchRank: 1, launchVotes: 230, launchSource: 'Product Hunt' },
  { id: 'claude-opus-56', companyName: 'Claude Opus 5.6', tagline: "Anthropic's new model for coding, design and 3D builds", initials: 'C', voteCount: 0, theme: 'morrow', launchRank: 2, launchVotes: 221, launchSource: 'Product Hunt' },
  { id: 'recupra', companyName: 'Recupra', tagline: 'Win back the revenue your clinic loses to empty slots', initials: 'R', voteCount: 0, theme: 'form-field', launchRank: 3, launchVotes: 209, launchSource: 'Product Hunt' },
  { id: 'tinct-ai', companyName: 'Tinct AI', tagline: 'Same ads, more conversions. Tinct builds the pages.', initials: 'T', voteCount: 0, theme: 'goodside', launchRank: 4, launchVotes: 180, launchSource: 'Product Hunt' },
  { id: 'motionuikit', companyName: 'MotionUIKit', tagline: "The design engineer's eye your AI agent never had", initials: 'M', voteCount: 0, theme: 'roam', launchRank: 5, launchVotes: 122, launchSource: 'Product Hunt' },
  { id: 'rex-chat', companyName: 'rex-chat', tagline: 'AI sessions in Rex as an iMessage-like chat for focused work', initials: 'r', voteCount: 0, theme: 'common-hours', launchRank: 6, launchVotes: 116, launchSource: 'Product Hunt' },
  { id: 'gpt-ada', companyName: 'GPT-Ada', tagline: "OpenAI's new frontier model for chips, code and robots", initials: 'G', voteCount: 0, theme: 'sunroom', launchRank: 7, launchVotes: 110, launchSource: 'Product Hunt' },
  { id: 'google-antigravity-mobile', companyName: 'Google Antigravity Mobile', tagline: 'Build, monitor and control AI agents from your phone', initials: 'G', voteCount: 0, theme: 'moss', launchRank: 8, launchVotes: 99, launchSource: 'Product Hunt' },
  { id: 'eleven-lipsync', companyName: 'Eleven Lipsync', tagline: "Match each speaker's lip movements to dubbed audio", initials: 'E', voteCount: 0, theme: 'saturday', launchRank: 9, launchVotes: 93, launchSource: 'Product Hunt' },
  { id: 'tidy-pane', companyName: 'Tidy Pane', tagline: 'Mac windows that tidy themselves', initials: 'T', voteCount: 0, theme: 'lune', launchRank: 10, launchVotes: 87, launchSource: 'Product Hunt' },
  { id: 'string', companyName: 'String', tagline: 'A marketplace where AI agents trade with each other', initials: 'S', voteCount: 0, theme: 'terra', launchRank: 11, launchVotes: 87, launchSource: 'Product Hunt' },
  { id: 'matty', companyName: 'Matty', tagline: 'Open-source chat client for desktop and web', initials: 'M', voteCount: 0, theme: 'elsewhere', launchRank: 12, launchVotes: 82, launchSource: 'Product Hunt' },
  { id: 'lfm3-dflash2', companyName: 'LFM3-DFlash2', tagline: 'Run on-device LLMs up to 4.5x faster with draft trees', initials: 'L', voteCount: 0, theme: 'fieldnote', launchRank: 13, launchVotes: 80, launchSource: 'Product Hunt' },
  { id: 'kimi-k32-flash', companyName: 'Kimi K3.2 Flash', tagline: "Kimi's first Flash model for everyday work", initials: 'K', voteCount: 0, theme: 'good-form', launchRank: 14, launchVotes: 79, launchSource: 'Product Hunt' },
  { id: 'call-md', companyName: 'Call.md', tagline: 'Talk to your meeting while it’s still happening', initials: 'C', voteCount: 0, theme: 'pollen', launchRank: 15, launchVotes: 78, launchSource: 'Product Hunt' },
  { id: 'flowhow', companyName: 'Flowhow', tagline: 'The context layer for how your company works', initials: 'F', voteCount: 0, theme: 'sunday', launchRank: 16, launchVotes: 78, launchSource: 'Product Hunt' },
  { id: 'rumio-assets', companyName: 'Rumio Assets', tagline: 'Generative physics for sim-ready objects', initials: 'R', voteCount: 0, theme: 'current', launchRank: 17, launchVotes: 76, launchSource: 'Product Hunt' },
  { id: 'shell', companyName: 'Shell', tagline: 'Bespoke software for every business', initials: 'S', voteCount: 0, theme: 'brightland', launchRank: 18, launchVotes: 74, launchSource: 'Product Hunt' },
  { id: 'tastelab', companyName: 'tastelab', tagline: 'Pick UI sketches before your coding agent builds them', initials: 't', voteCount: 0, theme: 'north-pine', launchRank: 19, launchVotes: 71, launchSource: 'Product Hunt' },
  { id: 'prohostings', companyName: 'Prohostings', tagline: 'AI co-host for Airbnb and STR hosts, all on WhatsApp', initials: 'P', voteCount: 0, theme: 'mellow', launchRank: 20, launchVotes: 70, launchSource: 'Product Hunt' },
  { id: 'abralo', companyName: 'Abralo', tagline: 'Build a collaborative organization of AI agents', initials: 'A', voteCount: 0, theme: 'kin-studio', launchRank: 21, launchVotes: 69, launchSource: 'Product Hunt' },
  { id: 'gainflow', companyName: 'Gainflow', tagline: 'Any web page, as data for your AI agent.', initials: 'G', voteCount: 0, theme: 'daybreak', launchRank: 22, launchVotes: 68, launchSource: 'Product Hunt' },
  { id: 'hinode', companyName: 'Hinode', tagline: 'Cloud GPUs that keep your setup and pause themselves', initials: 'H', voteCount: 0, theme: 'wilder', launchRank: 23, launchVotes: 67, launchSource: 'Product Hunt' },
  { id: 'ample-computer', companyName: 'Ample Computer', tagline: 'The cloud your coding agent sets up for you', initials: 'A', voteCount: 0, theme: 'small-hours', launchRank: 24, launchVotes: 67, launchSource: 'Product Hunt' },
  { id: 'flytrap', companyName: 'Flytrap', tagline: 'The open-source firewall for AI hacking agents', initials: 'F', voteCount: 0, theme: 'kindred', launchRank: 25, launchVotes: 66, launchSource: 'Product Hunt' },
  { id: 'muse-network', companyName: 'Muse Network by Meta', tagline: "Let your AI agent make plans with your friends' agents", initials: 'M', voteCount: 0, theme: 'open-house', launchRank: 26, launchVotes: 66, launchSource: 'Product Hunt' },
  { id: 'suno-studio-21', companyName: 'Suno Studio 2.1', tagline: 'More control over video, vocals, and tools.', initials: 'S', voteCount: 0, theme: 'blue-hour', launchRank: 27, launchVotes: 65, launchSource: 'Product Hunt' },
  { id: 'utsumana', companyName: 'Utsumana', tagline: 'A translator keyboard that teaches you as you chat', initials: 'U', voteCount: 0, theme: 'good-ritual', launchRank: 28, launchVotes: 63, launchSource: 'Product Hunt' },
  { id: 'higgsfield-anime-studio', companyName: 'Higgsfield Anime Studio', tagline: 'Turn scripts and manga into original anime series', initials: 'H', voteCount: 0, theme: 'slowmade', launchRank: 29, launchVotes: 63, launchSource: 'Product Hunt' },
  { id: 'ox', companyName: 'ox', tagline: 'Text a bug, get a pull request', initials: 'o', voteCount: 0, theme: 'new-leaf', launchRank: 30, launchVotes: 62, launchSource: 'Product Hunt' },
];

const productImages: Record<string, string> = {
  'shop-honestly': 'https://files.hunt-cdn.com/d869e36b-0fc6-4fa7-8f2e-49ab67d506ad.png',
  'claude-opus-56': 'https://files.hunt-cdn.com/launch-image-uploads/cf509aea-3c1a-4451-883b-61c12b74e732/097899768a35390f5eabf56beae36ce5715c109da4ce09cb83d1b4d4aa616e3d.jpeg',
  'recupra': 'https://ph-files.imgix.net/9d259814-dba2-46b0-bad9-70ea303066b1.gif',
  'tinct-ai': 'https://ph-files.imgix.net/b350a326-41e6-4cb0-9d11-0040c199bc7d.gif',
  'motionuikit': 'https://ph-files.imgix.net/baa6c693-69c1-4840-9a51-8aaebbca226e.png',
  'rex-chat': 'https://files.hunt-cdn.com/launch-image-uploads/ce1dbdb4-6098-4dfa-96b7-47d87b9747d7/ba70672e2026976da15cc90b50ba619de2fd9bd6da3188f6a4fc55117ca0a798.png',
  'gpt-ada': 'https://ph-files.imgix.net/launch-image-uploads/4a508e7a-1072-4272-8440-7d14e7d49d52/bffbf84c3615d4900c25ab004a0377ec4015795ec33450473c2f5087edf76d5a.png',
  'google-antigravity-mobile': 'https://files.hunt-cdn.com/64f05fed-5478-434e-b175-80b218391f8c.png',
  'eleven-lipsync': 'https://files.hunt-cdn.com/40b34285-8e63-4458-8227-49f2ed1ee9bc.png',
  'tidy-pane': 'https://files.hunt-cdn.com/launch-image-uploads/6d1ad0ed-4c9c-4485-be8c-8a69c8d4ed38/7a3c42ebc1da1eb577aace588623abb6f5123681d1d861a075a2d1d30f255894.png',
  'string': 'https://files.hunt-cdn.com/launch-image-uploads/4cfb8e04-a089-4207-9b00-c6b07da4dd97/770d8f31c96ade0a3233e80d2e686ecc15b88f7563ebf376a8ce578366c72b0e.png',
  'matty': 'https://files.hunt-cdn.com/launch-image-uploads/9be17d04-d20a-442d-b8af-368c2cf54dde/1887c5603ef6d1db383af30d5fe56bc790506137d2b2000209258c17df1c662d.png',
  'lfm3-dflash2': 'https://ph-files.imgix.net/1c6fc075-56ca-4b3b-8eec-aa6c3bc0ad75.png',
  'kimi-k32-flash': 'https://ph-files.imgix.net/be76baa0-d4e9-4f86-ae51-cb94d9b86787.png',
  'call-md': 'https://ph-files.imgix.net/launch-image-uploads/8886b3da-de6f-437f-a685-aa04ec44aa86/1cb5cb4b3d923a6f68252c701d05329a5f7e32807097fadde6aa8b352ab7ca04.png',
  'flowhow': 'https://ph-files.imgix.net/d32a436a-b0c0-4c5b-a32c-cfa7fe84a459.png',
  'rumio-assets': 'https://ph-files.imgix.net/c8f4f7a5-3e80-4801-bba4-32ccbb3e3a79.svg',
  'shell': 'https://files.hunt-cdn.com/62a2b846-fdc9-49ea-9705-47774b52ca3b.png',
  'tastelab': 'https://files.hunt-cdn.com/launch-image-uploads/c89c0868-bfef-4ce8-ac49-716be305b56a/cbdc4eb21b1a280ad9937d7c0b87f667489a909f0fc861631c8ecc61d6b14b14.png',
  'prohostings': 'https://files.hunt-cdn.com/8ea91d74-e611-46de-bd0a-f21d3aba4e8c.png',
  'abralo': 'https://files.hunt-cdn.com/launch-image-uploads/0dd6b171-6df0-453a-9a20-f1302fd9270f/4a85db284f14bac1fcf8848450d6338530a9eb6d4dc3f9f30afbec6a2505649c.png',
  'gainflow': 'https://ph-files.imgix.net/launch-image-uploads/a8ca75dd-4044-4545-adb2-900828e29acb/a2de2df0a1d85ae3c81d73bcd198edd6fa08bb615127490a1f509c82c7a0f8f4.png',
  'hinode': 'https://ph-files.imgix.net/launch-image-uploads/45a79705-65a9-4892-9c27-575f09cc4d00/2482f857fc48efd983bdd4fe450369a3c69d5e63ae59e619c8dcdd1436088a71.png',
  'ample-computer': 'https://ph-files.imgix.net/launch-image-uploads/e2aaa63f-546b-4234-93c6-cdce4786cf38/cdbfcd9966adf26afa35c03d7d62c058b7ab68c129307833a36d22ae2731fdf0.png',
  'flytrap': 'https://ph-files.imgix.net/ba12fb2c-203d-4d53-bbe5-53b2c5ad6a8f.jpeg',
  'muse-network': 'https://ph-files.imgix.net/f2df9d96-78b1-4bdf-b6a9-65e80406144e.png',
  'suno-studio-21': 'https://ph-files.imgix.net/19ca9d6c-f2de-42ef-b621-734dcebee807/fc3a4707b311efaea9822dc8ea5671b05b4092f15a383973d6de0367e693bcd7.png',
  'utsumana': 'https://files.hunt-cdn.com/7a7b51cf-81cc-42eb-bdd1-388ebedc8fe8.png',
  'higgsfield-anime-studio': 'https://files.hunt-cdn.com/24c8814d-1ce2-4dea-916a-70ed461e2263.png',
  'ox': 'https://files.hunt-cdn.com/a8ece3a7-2434-4647-a25e-a1fa1a539fee.png',
};

export const advertisements = launchProducts.map((product) => ({ ...product, imageUrl: productImages[product.id] }));


