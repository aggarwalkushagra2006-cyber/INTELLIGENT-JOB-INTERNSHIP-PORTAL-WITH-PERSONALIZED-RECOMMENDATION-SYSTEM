/**
 * Interview Preparation Intelligence Engine
 * Generates context-aware advice, technical focus areas, probable interview questions,
 * and strategic playbooks based on company, role type, and round type.
 */

export interface ContextAwarePrepAdvice {
  companyName: string;
  industryCategory: string;
  roleCategory: string;
  roundCategory: string;
  companyTagline: string;
  interviewStyle: string;
  cultureInsight: string;
  techFocusAreas: {
    topic: string;
    description: string;
    priority: 'Critical' | 'High' | 'Recommended';
  }[];
  mustReviewConcepts: string[];
  likelyQuestions: {
    question: string;
    context: string;
    suggestedApproach: string;
  }[];
  questionsToAskInterviewer: string[];
  strategyPlaybook: {
    phase: string;
    duration: string;
    action: string;
  }[];
  preFlightChecklist: {
    id: string;
    text: string;
    category: 'Environment' | 'Technical' | 'Soft Skills';
  }[];
}

interface CompanyKnowledge {
  aliases: string[];
  industry: string;
  tagline: string;
  interviewStyle: string;
  cultureInsight: string;
  specialFocus: string[];
  companyQuestions: { question: string; context: string; suggestedApproach: string }[];
  suggestedCandidateQuestions: string[];
}

const COMPANY_KNOWLEDGE_BASE: Record<string, CompanyKnowledge> = {
  razorpay: {
    aliases: ['razorpay', 'rzp', 'razor pay'],
    industry: 'FinTech & Payments Infrastructure',
    tagline: "India's premier payment gateway, neo-banking, and merchant checkout rail",
    interviewStyle: 'Heavy emphasis on API idempotency, distributed consistency, zero-downtime payments, and responsive, error-tolerant checkout interfaces.',
    cultureInsight: 'High customer obsession, extreme attention to payment edge cases (double-debits, network timeouts), and ownership of end-to-end reliability.',
    specialFocus: [
      'Idempotency Keys & Webhook Retry Strategies (Exponential Backoff + Jitter)',
      'Distributed Caching with Redis & Rate Limiting algorithms (Token Bucket, Leaky Bucket)',
      'ACID guarantees across payment ledger records & database transaction isolation',
      'High-performance React checkout widgets: minimal bundle footprint, instant iframe rendering',
    ],
    companyQuestions: [
      {
        question: 'How do you design a payment processing endpoint to guarantee that a network timeout never causes a double charge?',
        context: 'Crucial for payment gateways where retry storms can drain accounts.',
        suggestedApproach: 'Explain unique idempotency keys stored in Redis/DB with atomic conditional inserts before initiating payment provider communication.',
      },
      {
        question: 'Walk me through how you would architect a webhook delivery system that reliably pushes 50,000 payment events per second to external merchant servers.',
        context: 'Razorpay routes webhook callbacks to thousands of merchants whose servers may be slow or down.',
        suggestedApproach: 'Discuss Kafka/RabbitMQ dead-letter queues, worker pools, exponential backoff with circuit breakers, and webhook signing using HMAC-SHA256.',
      },
      {
        question: 'In a React application, how do you handle state transitions for asynchronous multi-step payment flows without UI flickering or race conditions?',
        context: 'Frontend reliability in financial flows.',
        suggestedApproach: 'Mention useTransition, state machines (XState or reducer), abort controllers for stale API requests, and optimistic UI with robust rollback.',
      },
    ],
    suggestedCandidateQuestions: [
      'How does Razorpay manage zero-downtime database migrations during peak festive sale traffic spikes?',
      'What does the feedback loop look like between the developer tooling team and product engineers working on the checkout SDK?',
      'How are teams addressing international payment rail compliance and multi-currency settlement latency?',
    ],
  },
  cred: {
    aliases: ['cred', 'dreamplug'],
    industry: 'Premium FinTech & Member Experience',
    tagline: 'High-trust member community and ultra-polished consumer financial ecosystem',
    interviewStyle: 'Relentless bar for UI/UX craftsmanship, 60fps micro-interactions, robust design token architecture, and low-latency frontend performance.',
    cultureInsight: 'Obsession with aesthetic excellence, typography, sound design, zero-reflow rendering, and rewarding user behavior.',
    specialFocus: [
      'Core Web Vitals mastery: LCP < 1.2s, INP < 100ms, and strict CLS = 0',
      'Design Token pipelines: synchronizing Figma tokens into CSS variables and Tailwind themes',
      'CSS compositing, GPU layer promotion (transform/opacity), and eliminating layout thrashing',
      'Client-side state hydration and optimistic cache updates for reward animations',
    ],
    companyQuestions: [
      {
        question: 'How would you build an interactive reward spinner or scratch card in React that renders smoothly at 60fps on low-tier mobile devices?',
        context: 'Signature CRED gamification UI.',
        suggestedApproach: 'Use CSS transform / will-change, requestAnimationFrame, Canvas/WebGL offloading, avoiding React re-renders during drag or animation loops.',
      },
      {
        question: 'How do you structure design tokens in a large frontend codebase to support seamless dynamic light/dark theming and custom seasonal palettes?',
        context: 'Scalable styling architecture.',
        suggestedApproach: 'Describe semantic abstraction tiers: Global palette -> Semantic tokens (surface, text, accent) -> Component tokens, implemented via CSS Custom Properties.',
      },
      {
        question: 'How do you measure and prevent layout shift (CLS) when dynamic credit score banners or promotional carousels load asynchronously?',
        context: 'Member experience smoothness.',
        suggestedApproach: 'Aspect-ratio CSS containers, skeleton placeholder reservations, font-display: swap with fallback metrics matching, and SSR pre-sizing.',
      },
    ],
    suggestedCandidateQuestions: [
      'What tooling or internal test rigs does CRED use to prevent layout regressions or FPS drops before shipping to production?',
      'How closely do frontend engineers collaborate with motion and 3D visual designers during product sprints?',
      'How is the team evolving the web application stack as desktop and tablet experiences expand?',
    ],
  },
  swiggy: {
    aliases: ['swiggy', 'bundl'],
    industry: 'Hyperlocal Logistics & Food/Instamart Commerce',
    tagline: "India's pioneer in hyper-fast food delivery, Instamart grocery, and dining experiences",
    interviewStyle: 'Massive scale real-time algorithms: geospatial indexing, dynamic surge pricing, rider dispatch optimization, and high concurrency order pipelines.',
    cultureInsight: 'Action-oriented, data-backed decision making, resilient systems that handle sudden monsoon rushes and IPL tournament match spikes.',
    specialFocus: [
      'Geospatial indexing: Uber H3, Google S2, Geohashing, and spatial queries',
      'Real-time bi-directional status streams using WebSockets, SSE, and MQTT',
      'High-throughput Redis cache clusters for live restaurant menus and delivery ETA estimation',
      'Dynamic ranking algorithms: cosine similarity vector search and multi-armed bandit rerankers',
    ],
    companyQuestions: [
      {
        question: 'How would you design the backend system that matches delivery partners to customer orders within 15 seconds across a city of 10 million people?',
        context: 'Core Swiggy dispatch engine.',
        suggestedApproach: 'Partition geographic space into H3 hexagonal cells. Run batch bipartite matching algorithms with worker queues, accounting for road distance and restaurant prep time.',
      },
      {
        question: 'How do you prevent cache stampedes when 500,000 cricket fans open the app simultaneously during the last over of an IPL match?',
        context: 'Extreme flash traffic bursts.',
        suggestedApproach: 'Probabilistic early cache expiration (XFetch algorithm), mutex locks on cache misses, stale-while-revalidate caching, and CDN edge caching for static menus.',
      },
      {
        question: 'Describe how you evaluate vector embeddings for a personalized dish recommendation feed.',
        context: 'AI/ML recommendation models.',
        suggestedApproach: 'Explain two-tower model architectures (user tower & item tower), cosine similarity, approximate nearest neighbor (ANN) with FAISS/HNSW, and online A/B testing on CTR/AOV.',
      },
    ],
    suggestedCandidateQuestions: [
      'How does Swiggy simulate extreme traffic events like IPL final overs in staging environments?',
      'What are the primary latency bottlenecks when serving real-time delivery ETA calculations to millions of concurrent app users?',
      'How does the ML team bridge the gap between offline model training and real-time inference on the edge?',
    ],
  },
  google: {
    aliases: ['google', 'alphabet'],
    industry: 'Global Big Tech & Hyperscale Infrastructure',
    tagline: "Organizing the world's information and building universally accessible software",
    interviewStyle: 'Rigorous data structures, algorithm efficiency (optimal Big-O), clean modular code, edge-case coverage, and planetary-scale system design.',
    cultureInsight: 'Engineering excellence, thoughtful collaboration, intellectual humility, and scalable abstractions.',
    specialFocus: [
      'Advanced DSA: Graph traversals, dynamic programming, heaps, trie, balanced BSTs',
      'Planetary distributed systems: MapReduce, Spanner, Paxos consensus, Bigtable',
      'Code quality: readability, separation of concerns, testability, defensive programming',
      'Googleyness: active listening, receptive to hints, constructive problem formulation',
    ],
    companyQuestions: [
      {
        question: 'Implement a distributed rate limiter that works accurately across 1,000 servers without introducing a single point of failure.',
        context: 'Google scale infrastructure.',
        suggestedApproach: 'Discuss token bucket algorithm with local memory buffers, sliding window counters, and gossip protocols or Redis clusters with Lua scripts.',
      },
    ],
    suggestedCandidateQuestions: [
      'What is the current technical trajectory of developer productivity and internal monorepo tooling at Google?',
      'How do teams balance rapid product experimentation with long-term infrastructure maintainability?',
    ],
  },
  microsoft: {
    aliases: ['microsoft', 'msft'],
    industry: 'Enterprise Software & Cloud Platforms',
    tagline: 'Empowering every person and organization on the planet to achieve more',
    interviewStyle: 'Pragmatic problem solving, OOP design patterns, enterprise scalability, and growth mindset behavioral assessment.',
    cultureInsight: 'Growth mindset, customer empathy, diversity and inclusion, long-term architectural stability.',
    specialFocus: [
      'Clean architectural patterns: SOLID principles, Dependency Injection, Repository pattern',
      'Asynchronous programming, thread safety, and resource cleanup',
      'Cloud design patterns: Circuit breaker, bulkhead, CQRS, event sourcing',
    ],
    companyQuestions: [
      {
        question: 'Design an autoscaling collaborative document editing service with conflict resolution.',
        context: 'Similar to Office Online / Google Docs.',
        suggestedApproach: 'Compare Operational Transformation (OT) vs CRDTs, WebSocket gateway clusters, and Redis pub/sub backbones.',
      },
    ],
    suggestedCandidateQuestions: [
      'How are cloud native Azure services integrated directly into developer workflows across different business groups?',
    ],
  },
};

export function getPreparationAdvice(
  company: string,
  roleTitle: string,
  roundType: string = 'Technical',
  existingTips: string[] = []
): ContextAwarePrepAdvice {
  const compNorm = (company || '').trim().toLowerCase();
  const roleNorm = (roleTitle || '').trim().toLowerCase();
  const roundNorm = (roundType || '').trim().toLowerCase();

  // 1. Identify Company
  let matchedCompanyKey = Object.keys(COMPANY_KNOWLEDGE_BASE).find((key) => {
    const k = COMPANY_KNOWLEDGE_BASE[key];
    return k.aliases.some((alias) => compNorm.includes(alias));
  });

  const companyData: CompanyKnowledge = matchedCompanyKey
    ? COMPANY_KNOWLEDGE_BASE[matchedCompanyKey]
    : {
        aliases: [compNorm],
        industry: compNorm.includes('bank') || compNorm.includes('pay') ? 'FinTech & Payments' : 'Modern Tech & Digital Platforms',
        tagline: `Fast-growing technology company delivering high-impact products`,
        interviewStyle: `Practical coding, architectural modularity, real-world bug troubleshooting, and clean communication.`,
        cultureInsight: `Values high ownership, clear problem breakdown, proactive communication, and continuous learning.`,
        specialFocus: [
          'Code modularity and separation of concerns',
          'Efficient data retrieval and API error handling',
          'Production-readiness: typing, input sanitization, and unit testing',
        ],
        companyQuestions: [
          {
            question: `How would you structure a production-grade application for ${roleTitle} to maintain reliability under sudden traffic surges?`,
            context: 'Assessing system architecture and defensive coding.',
            suggestedApproach: 'Discuss scalable layering, caching, graceful degradation, and observability (metrics/logging).',
          },
        ],
        suggestedCandidateQuestions: [
          `What are the most challenging technical initiatives your team is planning for the next two quarters?`,
          `How does the team prioritize technical debt against rapid product feature delivery?`,
          `What does a typical day look like for a high-performing engineer in this role?`,
        ],
      };

  // 2. Identify Role Classification
  let roleCategory = 'Full-Stack Engineering';
  let roleFocusTopics: { topic: string; description: string; priority: 'Critical' | 'High' | 'Recommended' }[] = [];
  let mustReviewConcepts: string[] = [];

  if (roleNorm.includes('front') || roleNorm.includes('ui') || roleNorm.includes('react') || roleNorm.includes('next')) {
    roleCategory = 'Frontend & UI Architecture';
    roleFocusTopics = [
      {
        topic: 'React 18/19 & Concurrent Rendering',
        description: 'useTransition, useDeferredValue, Suspense boundaries, and minimizing unnecessary re-renders.',
        priority: 'Critical',
      },
      {
        topic: 'Web Performance & Core Web Vitals',
        description: 'LCP (Largest Contentful Paint), INP (Interaction to Next Paint), CLS (Cumulative Layout Shift) optimization.',
        priority: 'Critical',
      },
      {
        topic: 'Design Systems & CSS Architecture',
        description: 'Tailwind CSS token orchestration, CSS custom properties, responsive breakpoints, and dark mode transitions.',
        priority: 'High',
      },
      {
        topic: 'Browser APIs & Network Optimization',
        description: 'IntersectionObserver, requestAnimationFrame, AbortController, caching strategies, and bundle splitting.',
        priority: 'Recommended',
      },
    ];
    mustReviewConcepts = [
      'React Hook lifecycle & dependency array pitfalls (useEffect vs useLayoutEffect)',
      'Virtual DOM reconciliation algorithm and key prop best practices',
      'State management trade-offs (Context API vs Zustand vs Server State like TanStack Query)',
      'Accessibility (WCAG 2.1 AA): semantic HTML, ARIA attributes, keyboard navigation traps',
    ];
  } else if (roleNorm.includes('ai') || roleNorm.includes('ml') || roleNorm.includes('machine learning') || roleNorm.includes('data')) {
    roleCategory = 'AI / ML & Applied Science';
    roleFocusTopics = [
      {
        topic: 'Vector Search & Embedding Spaces',
        description: 'Cosine similarity, HNSW / FAISS indexing, dimensionality reduction, and vector databases.',
        priority: 'Critical',
      },
      {
        topic: 'Recommendation & Ranking Pipelines',
        description: 'Collaborative filtering, Two-Tower neural models, candidate generation, and real-time reranking.',
        priority: 'Critical',
      },
      {
        topic: 'Model Evaluation & Metrics',
        description: 'Precision@K, Recall@K, NDCG, ROC-AUC, F1-Score, and diagnosing data leakage.',
        priority: 'High',
      },
      {
        topic: 'Production ML Serving & Latency',
        description: 'ONNX runtime, model quantization (INT8/FP16), batching inference requests, and feature store caching.',
        priority: 'Recommended',
      },
    ];
    mustReviewConcepts = [
      'Cold-start problem mitigation in recommendation engines',
      'Bias-variance tradeoff and cross-validation strategies for temporal data',
      'Feature engineering: normalization, one-hot vs target encoding, handling missing values',
      'LLM integration patterns: RAG (Retrieval-Augmented Generation), prompt tuning, and token cost budgeting',
    ];
  } else if (roleNorm.includes('back') || roleNorm.includes('distributed') || roleNorm.includes('system') || roleNorm.includes('node') || roleNorm.includes('go')) {
    roleCategory = 'Backend & Distributed Systems';
    roleFocusTopics = [
      {
        topic: 'Database Schema & Query Optimization',
        description: 'B-Tree vs LSM-Tree indexes, query execution plans (EXPLAIN ANALYZE), connection pooling, and replication.',
        priority: 'Critical',
      },
      {
        topic: 'Asynchronous Messaging & Event Streams',
        description: 'Kafka topics/partitions, consumer group lag, RabbitMQ fanout exchanges, idempotency in message handlers.',
        priority: 'Critical',
      },
      {
        topic: 'Distributed Caching & Concurrency',
        description: 'Redis data structures, cache-aside vs write-through, handling cache stampedes and split-brain scenarios.',
        priority: 'High',
      },
      {
        topic: 'API Security & Rate Limiting',
        description: 'JWT validation, OAuth2 authorization flows, token bucket algorithms, and DDoS defense.',
        priority: 'Recommended',
      },
    ];
    mustReviewConcepts = [
      'CAP theorem and trade-offs between consistency and availability in partition events',
      'Database isolation levels (Read Committed vs Repeatable Read vs Serializable)',
      'gRPC vs REST vs GraphQL performance benchmarks and schema evolution',
      'Distributed locking strategies (Redlock algorithm, optimistic locking with versions)',
    ];
  } else {
    // General Full Stack
    roleCategory = 'Full-Stack Software Engineering';
    roleFocusTopics = [
      {
        topic: 'End-to-End Type Safety & Data Flow',
        description: 'TypeScript interfaces, shared API contracts, input validation with Zod, and error boundaries.',
        priority: 'Critical',
      },
      {
        topic: 'API Design & Idempotent Mutations',
        description: 'RESTful conventions, pagination (cursor-based vs offset), status codes, and webhook security.',
        priority: 'Critical',
      },
      {
        topic: 'Database Queries & State Management',
        description: 'Relational vs document databases, transactional integrity, and reactive UI state synchronization.',
        priority: 'High',
      },
      {
        topic: 'Deployment, CI/CD & Observability',
        description: 'Containerization with Docker, environment configuration, structured logging, and health check probes.',
        priority: 'Recommended',
      },
    ];
    mustReviewConcepts = [
      'Client-side vs Server-side rendering (SSR vs CSR vs SSG)',
      'Cross-Origin Resource Sharing (CORS) preflight requests and secure cookie headers',
      'SQL indexing essentials (composite indexes, leftmost prefix rule)',
      'Designing idempotent POST/PUT endpoints with request tokens',
    ];
  }

  // 3. Identify Round Playbook
  let roundCategory = 'Live Coding & Technical Problem Solving';
  let strategyPlaybook: { phase: string; duration: string; action: string }[] = [];

  if (roundNorm.includes('design') || roundNorm.includes('system') || roundNorm.includes('arch')) {
    roundCategory = 'System Design & Architecture Evaluation';
    strategyPlaybook = [
      { phase: 'Requirements & Scope', duration: '0 - 5 min', action: 'Clarify functional requirements (core user journeys) and non-functional requirements (DAU, write/read QPS, latency SLAs, durability).' },
      { phase: 'Back-of-Envelope Math', duration: '5 - 10 min', action: 'Calculate read/write throughput, storage per year, network bandwidth, and cache memory requirements.' },
      { phase: 'High-Level Architecture', duration: '10 - 25 min', action: 'Draw core components: CDN, Load Balancer, API Gateway, Microservices, Primary/Replica DBs, Redis cache, and message queues.' },
      { phase: 'Deep Dive & Bottlenecks', duration: '25 - 40 min', action: 'Address data partitioning (sharding key), database replication lag, caching strategies, and single points of failure.' },
      { phase: 'Wrap-Up & Candidate Questions', duration: '40 - 45 min', action: 'Summarize trade-offs made and ask 2 thoughtful questions about their engineering scale.' },
    ];
  } else if (roundNorm.includes('hr') || roundNorm.includes('cultural') || roundNorm.includes('behavioral')) {
    roundCategory = 'Behavioral & Cultural Values';
    strategyPlaybook = [
      { phase: 'Elevator Pitch', duration: '0 - 5 min', action: 'Concise 90-second journey highlighting your impact, tech interests, and why this company excites you.' },
      { phase: 'Core Behavioral Scenarios', duration: '5 - 30 min', action: 'Structure every scenario using STAR (Situation, Task, Action, Result). Focus heavily on YOUR individual actions.' },
      { phase: 'Company Alignment', duration: '30 - 38 min', action: `Demonstrate genuine alignment with ${companyData.cultureInsight}. Mention specific products or initiatives you admire.` },
      { phase: 'Your Strategic Questions', duration: '38 - 45 min', action: 'Ask open-ended questions about company trajectory, mentorship culture, and team dynamics.' },
    ];
  } else {
    // Live Coding / Algorithmic
    roundCategory = 'Live Coding & Algorithm Screening';
    strategyPlaybook = [
      { phase: 'Clarification & Edge Cases', duration: '0 - 5 min', action: 'Listen carefully. Do NOT write code yet. Restate the problem, ask about input bounds, null/empty cases, and duplicate values.' },
      { phase: 'Brute Force & Optimal Strategy', duration: '5 - 12 min', action: 'State the naive brute force (O(n²)). Propose the optimal approach (e.g. hash map O(n) or two pointers), state Big-O, and confirm interviewer agrees before coding.' },
      { phase: 'Clean Implementation', duration: '12 - 32 min', action: 'Write clean, modular code with descriptive variable names. Talk aloud continuously to narrate your thought process.' },
      { phase: 'Dry Run & Edge Testing', duration: '32 - 40 min', action: 'Step through an example line-by-line using a test case comment block. Verify boundary conditions (empty, 1 item, large input).' },
      { phase: 'Q&A & Discussion', duration: '40 - 45 min', action: 'Discuss memory/CPU optimizations and ask the interviewer questions about the team.' },
    ];
  }

  // Pre-flight checklist
  const preFlightChecklist = [
    { id: 'chk-env-1', text: 'Test microphone, headphones, and HD webcam in Google Meet green room', category: 'Environment' as const },
    { id: 'chk-env-2', text: 'Close high-memory background apps and notifications (Slack, Discord, tabs)', category: 'Environment' as const },
    { id: 'chk-tech-1', text: `Review ${company}'s core product architecture and recent engineering updates`, category: 'Technical' as const },
    { id: 'chk-tech-2', text: `Keep your clean IDE ready with Node.js/Python and TypeScript configured`, category: 'Technical' as const },
    { id: 'chk-soft-1', text: `Prepare 2 thoughtful questions specifically for ${company}'s engineering leads`, category: 'Soft Skills' as const },
    { id: 'chk-soft-2', text: 'Have water nearby and adopt an upright, calm, energetic posture', category: 'Soft Skills' as const },
  ];

  // Merge any custom tips passed in
  if (existingTips && existingTips.length > 0) {
    existingTips.forEach((tip) => {
      mustReviewConcepts.unshift(tip);
    });
  }

  return {
    companyName: company,
    industryCategory: companyData.industry,
    roleCategory,
    roundCategory,
    companyTagline: companyData.tagline,
    interviewStyle: companyData.interviewStyle,
    cultureInsight: companyData.cultureInsight,
    techFocusAreas: roleFocusTopics,
    mustReviewConcepts: Array.from(new Set(mustReviewConcepts)).slice(0, 5),
    likelyQuestions: companyData.companyQuestions,
    questionsToAskInterviewer: companyData.suggestedCandidateQuestions,
    strategyPlaybook,
    preFlightChecklist,
  };
}
