/**
 * Semua isi portofolio ada di file ini.
 * Cara kerja masih CONTOH: sesuaikan dengan yang benar-benar Anda tawarkan.
 */

export const SECTION_IDS = [
  "hero",
  "experience",
  "skills",
  "projects",
  "contact",
] as const;
export type SectionId = (typeof SECTION_IDS)[number];

/** Kelompok skill. Menentukan tanda di tombol dan bentuk benda 3D. */
export type SkillLayer = "frontend" | "backend" | "database";

export interface Skill {
  id: string;
  name: string;
  description: string;
  layer: SkillLayer;
}

export interface Experience {
  id: string;
  role: string;
  company: string;
  location?: string;
  period: string;
  summary: string;
  /** Alat yang dipakai di pekerjaan ini. Nama yang sama dengan di daftar skill ikut menyala di adegan 3D. */
  stack: string[];
}

/** Satu layar di jendela proyek. Simpan gambarnya di public/projects/. */
export interface ProjectScreen {
  /** Nama pendek di tombol langkah, misalnya 'Home'. Jangan sama dalam satu proyek. */
  label: string;
  /**
   * Tampilan desktop, lebar 1280. Yang terlihat 1280x800; kalau gambarnya lebih tinggi (paling pas sampai
   * 4500), sisanya terlihat saat gambarnya disorot mouse, atau diketuk di layar sentuh.
   */
  src: string;
  /** Isi gambarnya, untuk pembaca layar. */
  alt: string;
  /** Tampilan HP, lebar 585, tinggi 1200 sampai 5250. Kalau kosong, tampilan desktop yang dipakai. */
  phoneSrc?: string;
}

export interface Project {
  id: string;
  title: string;
  summary: string;
  stack: string[];
  /** Masalah klien atau pengguna sebelum proyek ini ada. */
  problem?: string;
  /** Yang Anda buat. Tampil sebagai "solution:", atau "built:" kalau problem kosong. */
  solution?: string;
  /** Hasil proyek, sebaiknya yang bisa dibuktikan. */
  result?: string;
  /** Peran Anda di proyek ini. */
  role?: string;
  /** Paling pas 2 sampai 4 layar. Tanpa ini, proyek tetap tampil dengan teksnya saja. */
  screens?: ProjectScreen[];
  /** Nama file di tab, misalnya 'booking.tsx'. Kalau kosong, dibuat dari kata pertama judul. */
  file?: string;
  /** Alamat situs yang sudah tayang, untuk tombol "Visit site". */
  demoUrl?: string;
  repoUrl?: string;
}

export interface ProcessStep {
  id: string;
  title: string;
  /** Yang terjadi di tahap ini. */
  activity: string;
  /** Lanjutan kalimat "You get ...". */
  outcome: string;
}

export const profile = {
  name: "Firman Ramadhan",
  intro: "Hi, I am",
  /** Satu kalimat untuk calon klien, paling banyak sekitar 10 kata. */
  headline: "A Fullstack Developer.",
  email: "firman19ramadhan@gmail.com",
  /** Contoh: '6281234567890'. Selama kosong, tombol WhatsApp tidak tampil. */
  whatsapp: "",
  /** File PDF di public/cv/. Kalau dikosongkan, tautan CV tidak tampil. */
  cvUrl: "/cv/firman-ramadhan-cv.pdf",
  links: [
    { label: "GitHub", url: "https://github.com/firmann19" },
    { label: "LinkedIn", url: "https://www.linkedin.com/in/firmanr19" },
  ],
};

/**
 * Kunci dari https://web3forms.com untuk mengirim isi formulir ke Gmail. Kunci ini memang boleh terlihat publik.
 * Selama kosong, formulir membuka aplikasi email pengunjung dengan pesan yang sudah terisi.
 */
export const contactFormKey: string = "a7bf10c6-a0cc-4f23-8739-38afe0e32c09";

/** Isi formulir "Discuss a project". */
export const inquiry = {
  /** Subjek email yang Anda terima, diikuti nama pengirimnya. */
  subject: "Project inquiry",
  /** Isi awal pesan WhatsApp. */
  opening: "I would like to discuss a project.",
  /** Pilihan "Project type". */
  projectTypes: ["Website", "Web app", "Dashboard", "Mobile app", "Not sure yet"],
};

/** CONTOH: sesuaikan dengan cara kerja Anda. */
export const processSteps: ProcessStep[] = [
  {
    id: "discussion",
    title: "Discussion",
    activity: "We go over your goals, needs, and deadline.",
    outcome: "a summary of your needs and a cost estimate.",
  },
  {
    id: "design",
    title: "Design",
    activity: "I plan the user flow and design the main pages.",
    outcome: "a draft you can comment on.",
  },
  {
    id: "development",
    title: "Development",
    activity: "I build the features one by one.",
    outcome: "a link to a test version you can try.",
  },
  {
    id: "launch",
    title: "Launch",
    activity: "I put the app on a server and check it with you.",
    outcome: "a live app, the source code, and a short guide.",
  },
];

/** Urutan lapisan, dari yang paling dekat dengan pengguna. */
export const skillLayers: SkillLayer[] = ["frontend", "backend", "database"];

export const layerLabels: Record<SkillLayer, string> = {
  frontend: "Frontend",
  backend: "Backend",
  database: "Database",
};

/** Ideal: 8 frontend, 3 backend, 3 database, supaya mudah disentuh di HP. */
export const skills: Skill[] = [
  {
    id: "react",
    name: "React",
    layer: "frontend",
    description: "Components, hooks, and state for interactive interfaces.",
  },
  {
    id: "nextjs",
    name: "Next.js",
    layer: "frontend",
    description: "React framework with routing and server rendering.",
  },
  {
    id: "typescript",
    name: "TypeScript",
    layer: "frontend",
    description: "Types that catch mistakes before the code runs.",
  },
  {
    id: "javascript",
    name: "JavaScript",
    layer: "frontend",
    description: "The base of everything that runs in the browser.",
  },
  {
    id: "html",
    name: "HTML",
    layer: "frontend",
    description: "Semantic, accessible page structure.",
  },
  {
    id: "css",
    name: "CSS",
    layer: "frontend",
    description: "Responsive layouts and animation.",
  },
  {
    id: "tailwind",
    name: "Tailwind",
    layer: "frontend",
    description: "Consistent styling right in the components.",
  },
  {
    id: "react-native",
    name: "React Native",
    layer: "frontend",
    description: "Mobile apps built with React.",
  },
  {
    id: "nodejs",
    name: "Node.js",
    layer: "backend",
    description: "Backend services written in JavaScript.",
  },
  {
    id: "nestjs",
    name: "Nest.js",
    layer: "backend",
    description: "Structured backend services and APIs in TypeScript.",
  },
  {
    id: "express",
    name: "Express",
    layer: "backend",
    description: "Routing and middleware for APIs.",
  },
  {
    id: "mysql",
    name: "MySQL",
    layer: "database",
    description: "Relational database for structured data.",
  },
  {
    id: "mongodb",
    name: "MongoDB",
    layer: "database",
    description: "Document database for data with a flexible structure.",
  },
  {
    id: "prisma",
    name: "Prisma",
    layer: "database",
    description: "Typed database models and queries from Node.js code.",
  },
];

export const experiences: Experience[] = [
  {
    id: "data-integrasi-inovasi",
    role: "Software Engineer",
    company: "PT. Data Integrasi Inovasi",
    location: "Tangerang, Indonesia",
    period: "Mar 2026 to present",
    summary:
      "Scalable web applications in a microservices architecture, deployed through Git and CI/CD.",
    stack: ["React", "Next.js", "TypeScript", "Tailwind"],
  },
  {
    id: "embreo",
    role: "Full Stack Developer",
    company: "Embreo Pte Ltd",
    location: "Singapore",
    period: "Jun 2024 to Dec 2025",
    summary:
      "Turned UI/UX designs into working features and led architecture, code reviews, and backend and API development.",
    stack: ["Nest.js", "MySQL", "Prisma", "RabbitMQ", "React Native", "Firebase"],
  },
  {
    id: "arai-rubber-seal",
    role: "Full Stack Developer Intern",
    company: "PT. Arai Rubber Seal Indonesia",
    location: "Tangerang, Indonesia",
    period: "Feb 2023 to Jun 2023",
    summary:
      "Built a web-based system for reporting damage to technology infrastructure.",
    stack: ["React", "Node.js", "Express", "MongoDB"],
  },
];

/** Tampil sebagai satu baris di bawah pengalaman. */
export const education = {
  degree: "Bachelor of Computer Science",
  school: "University of Raharja",
  period: "Aug 2020 to Oct 2024",
};

/**
 * Satu tab per proyek, urut dari kiri. Untuk menambah proyek, salin satu blok { ... } dan ganti id serta isinya.
 * Untuk menambah layar, tambahkan satu { label, src, alt } di screens.
 * Yang boleh dihapus: problem, solution, result, role, screens, file, demoUrl, dan repoUrl.
 */
export const projects: Project[] = [
  {
    id: "movement-engineering",
    title: "Movement Engineering",
    summary:
      "Company website for a rollingstock engineering consultancy in Queensland, Australia.",
    stack: ["Next.js", "React", "Tailwind CSS"],
    problem:
      "The previous site needed a visual refresh and a clearer path for visitors.",
    solution:
      "A page for each service, an overview of the sectors, project pages, a blog, and a consultation form.",
    result: "Positive feedback from the client.",
    role: "Fullstack developer, working with a design team and the agency WEAREBRAND.",
    screens: [
      {
        label: "Home",
        src: "/projects/movement-home.webp",
        phoneSrc: "/projects/movement-home-phone.webp",
        alt: "Movement Engineering home page: a large photo of a train, then an introduction, featured projects, and services",
      },
      {
        label: "Service",
        src: "/projects/movement-service.webp",
        phoneSrc: "/projects/movement-service-phone.webp",
        alt: "Design Engineering service page with an overview, what is covered, and related projects",
      },
      {
        label: "Projects",
        src: "/projects/movement-projects.webp",
        phoneSrc: "/projects/movement-projects-phone.webp",
        alt: "Project case studies page with filters and a list of rail projects with photos",
      },
      {
        label: "Contact",
        src: "/projects/movement-form.webp",
        phoneSrc: "/projects/movement-form-phone.webp",
        alt: "Contact page with an empty message form next to the company contact details",
      },
    ],
    file: "movement.tsx",
    demoUrl: "https://mvmteng.com.au/",
  },
  {
    id: "paris-transfers",
    title: "Paris airport transfers",
    summary:
      "Booking site for private transfers between Paris airports and hotels.",
    stack: ["Next.js", "React", "Tailwind CSS"],
    problem:
      "The previous site needed a better design and a smoother booking flow.",
    solution:
      "A quote form for one-way and return trips, with places, passengers, date, and time. Also fares and articles.",
    result: "Positive feedback from the client.",
    role: "Fullstack developer, working with a design team.",
    screens: [
      {
        label: "Quote form",
        src: "/projects/transfers-quote.webp",
        phoneSrc: "/projects/transfers-quote-phone.webp",
        alt: "Quote form with fields for pick-up, drop-off, passengers, date, and time, followed by common questions",
      },
      {
        label: "Routes",
        src: "/projects/transfers-routes.webp",
        phoneSrc: "/projects/transfers-routes-phone.webp",
        alt: "Routes page: four routes to central Paris, booking steps, and journey times",
      },
      {
        label: "Fares",
        src: "/projects/transfers-fares.webp",
        phoneSrc: "/projects/transfers-fares-phone.webp",
        alt: "Fares from Charles de Gaulle airport to central Paris by group size, then questions and service details",
      },
    ],
    file: "transfers.tsx",
    demoUrl: "https://disneyparisairporttransfer.com/",
  },
  {
    id: "true-high-collabs",
    title: "True High Collabs",
    summary: "Adults-only (18+) online shop in the UK.",
    stack: ["Next.js", "React", "Tailwind CSS"],
    problem:
      "The previous shop needed a visual update and a simpler way to order.",
    solution:
      "Product catalogue, wishlist, cart, accounts, order tracking, a blog, and an age check.",
    result: "Positive feedback from the client.",
    role: "Fullstack developer, working with a design team.",
    screens: [
      {
        label: "Cart",
        src: "/projects/shop-cart.webp",
        phoneSrc: "/projects/shop-cart-phone.webp",
        alt: "Cart page with no items in the cart",
      },
      {
        label: "Register",
        src: "/projects/shop-register.webp",
        phoneSrc: "/projects/shop-register-phone.webp",
        alt: "Empty registration form with name, email, and password fields",
      },
      {
        label: "Contact",
        src: "/projects/shop-contact.webp",
        phoneSrc: "/projects/shop-contact-phone.webp",
        alt: "Empty contact form with name, email, phone, and message fields",
      },
    ],
    file: "shop.tsx",
    demoUrl: "https://truehighcollabs.co.uk/",
  },
];
