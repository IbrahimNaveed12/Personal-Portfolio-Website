export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  period: string;
  status?: string;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  mode: string;
  period: string;
  summary: string;
}

export type ProjectStatus = 'live' | 'in development' | 'publishing soon' | 'concept preview';

export interface ProjectItem {
  id: string;
  title: string;
  status: ProjectStatus;
  summary: string;
  details: string;
  stack: string[];
  liveUrl?: string;
  codeUrl?: string;
  imageId?: string;
  imageUrl?: string;
  featured: boolean;
  published?: boolean;
  order?: number;
  previewKind: 'portal' | 'ats' | 'api' | 'tasks' | 'banking';
}

export interface MoreWorkItem {
  id: string;
  title: string;
  summary: string;
  liveUrl?: string;
  codeUrl?: string;
}

export interface CertificationItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  imageUrl: string;
  imageId?: string;
  verifyUrl: string;
  order: number;
  published: boolean;
}

export interface CommunityItem {
  id: string;
  text: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface ProfileSeed {
  name: string;
  preferredName: string;
  role: string;
  location: string;
  status: string;
  headline: string;
  tagline: string;
  about: string;
  email: string;
  whatsappNumber: string;
  seoTitle?: string;
  seoDescription?: string;
  links: {
    label: string;
    href: string;
  }[];
  featuredProjects: ProjectItem[];
  moreWork: MoreWorkItem[];
  experience: ExperienceItem[];
  stack: string[];
  certifications: CertificationItem[];
  education: EducationItem[];
  community: CommunityItem[];
  faqs: FaqItem[];
  facts: {
    value: number;
    suffix: string;
    label: string;
    detail: string;
  }[];
}

export const SEED_PROFILE: ProfileSeed = {
  name: 'Muhammad Ibrahim Naveed',
  preferredName: 'Ibraheem',
  role: 'Software Engineering undergraduate & Django intern',
  location: 'Lahore, Pakistan',
  status: 'Open to internships and collaborations',
  headline: 'I build and ship full-stack web apps.',
  tagline: 'From database schema to live deployment.',
  about:
    'Software Engineering undergraduate at COMSATS University Islamabad, Lahore Campus, and Django intern at Jamwah Studios. I build web apps with Django, JavaScript and Firebase, from database to live deployment.',
  email: 'ibrahimnaveed00@gmail.com',
  whatsappNumber: '',
  seoTitle: 'Muhammad Ibrahim Naveed — Full-Stack Web Developer',
  seoDescription:
    'Official portfolio of Muhammad Ibrahim Naveed, Software Engineering student at COMSATS Lahore and Django intern at Jamwah Studios. Explore projects & skills.',
  links: [
    { label: 'GitHub', href: 'https://github.com/IbrahimNaveed12' },
    {
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/muhammad-ibrahim-naveed/',
    },
    { label: 'Instagram', href: 'https://instagram.com/Mibraheemnaveed' },
    {
      label: 'Discord',
      href: 'https://discordapp.com/users/735830711470260224',
    },
  ],
  featuredProjects: [
    {
      id: 'nts-nat',
      title: 'NTS NAT Preparation Portal',
      status: 'live',
      summary:
        'Practice MCQs, mock tests, timed assessments, student access and performance tracking.',
      details:
        'Full test-preparation web application built with HTML, CSS, JavaScript and Firebase. Supports structured practice MCQs, full mock tests, countdown timers, gated student access and performance tracking across attempts.',
      stack: ['HTML', 'CSS', 'JavaScript', 'Firebase'],
      liveUrl: 'https://pathway-nat.web.app',
      featured: true,
      previewKind: 'portal',
    },
    {
      id: 'hiretrack',
      title: 'HireTrack',
      status: 'publishing soon',
      summary:
        'Job portal and applicant tracking system built with Python and Django.',
      details:
        'Full-stack job board and applicant tracking workflow covering listings, candidate applications and hiring stage management in Django.',
      stack: ['Python', 'Django'],
      featured: true,
      previewKind: 'ats',
    },
    {
      id: 'bookstore-api',
      title: 'Bookstore REST API',
      status: 'live',
      summary: 'Book details, pricing, stock tracking.',
      details:
        'Backend REST API built with Django and SQLite for managing catalog entries, pricing records and inventory stock levels.',
      stack: ['Django', 'REST API', 'SQLite'],
      liveUrl: 'https://django-week3-bookstore-api.vercel.app/',
      codeUrl: 'https://github.com/IbrahimNaveed12/django-week3-bookstore-api',
      featured: true,
      previewKind: 'api',
    },
    {
      id: 'task-manager',
      title: 'Task Manager',
      status: 'live',
      summary: 'CRUD, title search, status filters, image attachments.',
      details:
        'Server-rendered Django web application backed by SQLite with Bootstrap 5 UI, full create/read/update/delete workflows, search by title, status filtering and Pillow-powered image attachments.',
      stack: ['Django', 'Bootstrap 5', 'SQLite', 'Pillow'],
      liveUrl: 'https://ibrahimnaveed12.pythonanywhere.com/tasks/',
      codeUrl: 'https://github.com/IbrahimNaveed12/django-week2-task-manager',
      featured: true,
      previewKind: 'tasks',
    },
    {
      id: 'nexus-banking',
      title: 'NEXUS Neo-Banking',
      status: 'in development',
      summary: '3D dashboard with PIN lockout and audio cues.',
      details:
        'Interactive neo-banking interface combining Next.js, Three.js and Tailwind CSS with a three-attempt PIN lockout flow and audio feedback cues.',
      stack: ['Next.js', 'Three.js', 'Tailwind'],
      liveUrl: 'https://ibrahimnaveed12.github.io/Nexus-Banking-System/',
      codeUrl: 'https://github.com/IbrahimNaveed12/Nexus-Banking-System',
      featured: true,
      previewKind: 'banking',
    },
  ],
  moreWork: [
    {
      id: 'scientific-calculator',
      title: 'Scientific Calculator',
      summary: 'Built with GenAI.',
      liveUrl: 'https://calculator-pakistani.vercel.app/',
    },
    {
      id: 'django-week1',
      title: 'Django portfolio',
      summary: 'Internship week 1. Code only.',
      codeUrl: 'https://github.com/IbrahimNaveed12/django-week1',
    },
    {
      id: 'java-console-systems',
      title: 'Java console systems',
      summary:
        'Electricity billing, library fines, student management, ATM, cafe and hospital billing.',
      codeUrl: 'https://github.com/IbrahimNaveed12/java-codefiles',
    },
  ],
  experience: [
    {
      id: 'jamwah-studios',
      role: 'Django Intern',
      company: 'Jamwah Studios',
      mode: 'Remote',
      period: 'Nov–Dec 2026',
      summary:
        'Built Django applications across weekly deliverables: ORM models, REST APIs, CRUD workflows, debugging and Git.',
    },
  ],
  stack: [
    'Python',
    'Django',
    'REST APIs',
    'JavaScript',
    'Next.js',
    'Three.js',
    'Tailwind CSS',
    'Bootstrap 5',
    'HTML5',
    'CSS3',
    'Java',
    'C++',
    'C',
    'SQLite',
    'MongoDB',
    'Firebase',
    'Git',
    'GitHub',
    'Vercel',
    'VS Code',
    'Google Antigravity',
    'Canva',
  ],
  certifications: [
    {
      id: 'cert-jamwah-offer',
      title: 'Offer of Internship – Django Internships program',
      issuer: 'Jamwah Studios (Ref: JW-2026-0017)',
      date: '11 November 2026',
      imageUrl: '/assets/aistudio/image_033ea933.png',
      verifyUrl: 'https://jamwah-website.onrender.com/verify/JW-2026-0017',
      order: 1,
      published: true,
    },
    {
      id: 'cert-python-to-ai',
      title: 'Python to AI – 3-Day Bootcamp',
      issuer: 'GDGoC, COMSATS Wah',
      date: '2026-10-20',
      imageUrl: '/assets/aistudio/9a979867-3870-47ba-9952-9c35fe26b190_aa277d0d.png',
      verifyUrl: 'https://credsverse.com/credentials/9a979867-3870-47ba-9952-9c35fe26b190?preview=1',
      order: 2,
      published: true,
    },
    {
      id: 'cert-google-genai',
      title: 'Introduction to Generative AI',
      issuer: 'Google Cloud (Coursera)',
      date: 'Dec 25, 2026',
      imageUrl: '/assets/aistudio/image_34e389f2.png',
      verifyUrl: 'https://www.coursera.org/account/accomplishments/verify/GSLDU1GTCAW2',
      order: 3,
      published: true,
    },
    {
      id: 'cert-codelogix-genai',
      title: 'Generative AI Workshop',
      issuer: 'CODELOGIX Solutions',
      date: '',
      imageUrl: '/assets/aistudio/image_fe5e9358.png',
      verifyUrl: '',
      order: 4,
      published: true,
    },
    {
      id: 'cert-combine-agentic',
      title: 'Agentic AI Webinar',
      issuer: 'Combine Foundation',
      date: '24 November 2026',
      imageUrl: '/assets/aistudio/image_ad59e6c9.png',
      verifyUrl: '',
      order: 5,
      published: true,
    },
    {
      id: 'cert-msa-ai',
      title: 'Microsoft Student Ambassadors "Work Smarter with AI" Workshop',
      issuer: 'Microsoft Student Ambassadors',
      date: 'October 10, 2026',
      imageUrl: '/assets/aistudio/image_cc306d3e.png',
      verifyUrl: '',
      order: 6,
      published: true,
    },
    {
      id: 'cert-mslearn-git',
      title: 'Microsoft Learn "Introduction to Git"',
      issuer: 'Microsoft Learn',
      date: 'September 6, 2026',
      imageUrl: '/assets/aistudio/image_be8b1a89.png',
      verifyUrl: '',
      order: 7,
      published: true,
    },
  ],
  education: [
    {
      id: 'bs-se',
      degree: 'BS Software Engineering',
      institution: 'COMSATS University Islamabad, Lahore Campus',
      period: '2026–2030',
      status: 'in progress',
    },
    {
      id: 'ics',
      degree: 'ICS (Computer Science)',
      institution: 'Forman Christian College, Lahore',
      period: '2024–2026',
    },
    {
      id: 'matric',
      degree: 'Matric (Computer Science)',
      institution: 'The Punjab School, Lahore',
      period: '2022–2024',
    },
  ],
  community: [
    {
      id: 'comm-msa',
      text: 'Attended the Microsoft Student Ambassadors "Work Smarter with AI" workshop',
    },
    {
      id: 'comm-gdgoc-python-ai',
      text: 'Completed the GDGoC COMSATS Wah "Python to AI" 3-day bootcamp (Oct 2026)',
    },
    {
      id: 'comm-codelogix',
      text: 'Attended pre-hackathon workshops for the AI for Civic Solutions Hackathon 2026 (CODELOGIX)',
    },
    {
      id: 'comm-combine-agentic',
      text: 'Participated in the Combine Foundation "Agentic AI" webinar (Nov 2026)',
    },
  ],
  faqs: [
    {
      id: 'faq-study',
      question: 'What do you study?',
      answer:
        'I am pursuing a BS in Software Engineering at COMSATS University Islamabad, Lahore Campus (2026–2030), after completing ICS at Forman Christian College and Matric at The Punjab School in Lahore.',
    },
    {
      id: 'faq-internship',
      question: 'What did you do during your internship?',
      answer:
        'As a remote Django Intern at Jamwah Studios (Nov–Dec 2026), I built Django applications across weekly deliverables covering ORM models, REST APIs, CRUD workflows, debugging and Git.',
    },
    {
      id: 'faq-stack',
      question: 'Which technologies do you use?',
      answer:
        'My core web tools are Python, Django, REST APIs, JavaScript, Next.js, Three.js, Tailwind CSS, Bootstrap 5, HTML5, CSS3, SQLite, MongoDB and Firebase, alongside Java, C++, C, Git, GitHub, Vercel, VS Code, Google Antigravity and Canva.',
    },
    {
      id: 'faq-projects',
      question: 'What projects have you shipped?',
      answer:
        'Featured builds include NTS NAT Preparation Portal, HireTrack (publishing soon), Bookstore REST API, Task Manager and NEXUS Neo-Banking (in development). Additional work includes a Scientific Calculator, a week-1 Django portfolio and Java console systems.',
    },
    {
      id: 'faq-availability',
      question: 'Are you open to opportunities?',
      answer:
        'Yes. I am open to internships and collaborations.',
    },
    {
      id: 'faq-contact',
      question: 'How can I reach you?',
      answer:
        'Email me directly at ibrahimnaveed00@gmail.com, use the contact form at the bottom of this page to prefill an email draft, or connect via GitHub, LinkedIn, Instagram or Discord.',
    },
  ],
  facts: [
    {
      value: 5,
      suffix: '',
      label: 'Featured builds',
      detail: 'Web apps, REST APIs and dashboards',
    },
    {
      value: 3,
      suffix: '',
      label: 'Additional repos',
      detail: 'Calculator, Django portfolio and Java systems',
    },
    {
      value: 7,
      suffix: '',
      label: 'Certificates & letters',
      detail: 'Internship offer, bootcamps, courses and workshops',
    },
    {
      value: 2026,
      suffix: '',
      label: 'BS SE & internship year',
      detail: 'COMSATS Lahore and Jamwah Studios',
    },
  ],
};
