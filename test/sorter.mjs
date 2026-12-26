import { SHELVES, shelfFor } from '../assets/www/sorter.js';

const EXPECTED_SHELVES = [
  'Finance', 'Economics', 'Business', 'Philosophy', 'Psychology', 'Self-help',
  'Science', 'Medicine', 'Technology', 'Maths', 'History', 'Politics and law',
  'Religion', 'Fiction', 'Research papers'
];

const cases = [
  // --- Finance ---
  {
    name: 'Messy filename: Intelligent Investor',
    input: { title: '978-0-14_graham-intelligent_investor_FINAL(2).pdf', folder: 'Downloads', text: '' },
    want: 'Finance'
  },
  {
    name: 'Finance text-only: Indian equity & Nifty options',
    input: {
      title: 'Document.pdf',
      folder: 'Documents',
      text: 'Before deploying capital into Nifty weekly options, review your brokerage contract note and ledger statement carefully. A disciplined trader sizes every position using stop loss levels and checks implied volatility against historical drawdown. When evaluating midcap companies listed on the NSE and BSE, compare ROCE, free cash flow, and price to earnings ratios alongside SEBI disclosure filings.'
    },
    want: 'Finance'
  },
  {
    name: 'Finance: Zerodha / bank statement',
    input: {
      title: 'Statement_Apr2026_Mar2027.pdf',
      folder: '',
      text: 'Consolidated Account Statement and Demat Holdings Summary. Opening balance, NEFT and RTGS transfers, IFSC code HDFC0000240. Equity holdings include dividend payouts, capital gains summary for ITR filing, and systematic investment plan units with current NAV and AUM.'
    },
    want: 'Finance'
  },
  {
    name: 'Finance: Damodaran valuation title',
    input: { title: 'Aswath Damodaran - The Little Book of Valuation.epub', folder: 'Books', text: '' },
    want: 'Finance'
  },
  {
    name: 'Finance: Annual report with casual abstract mention (adversarial)',
    input: {
      title: 'HDFC_Annual_Report_2025_26.pdf',
      folder: 'Downloads',
      text: 'Board of Directors Report to Shareholders. In the abstract, credit growth appears uniform across regions, yet our audited financial statements show steady improvement in net interest margin, CASA deposits, and gross non-performing assets. Standalone balance sheet, cash flow statement, EBITDA, and earnings per share are prepared under Ind AS.'
    },
    want: 'Finance'
  },
  {
    name: 'Finance textbook mentioning abstract (adversarial)',
    input: {
      title: 'Corporate Finance Theory and Practice 4th Edition.pdf',
      folder: 'Books',
      text: 'Table of Contents. Chapter 1: Introduction to Valuation. All rights reserved. No part of this book may be reproduced. Students often treat discounted cash flow as an abstract exercise, yet estimating WACC, cost of capital, and terminal free cash flow is the core of corporate finance. We examine balance sheets, capital structure, dividend policy, and Black-Scholes option pricing.'
    },
    want: 'Finance'
  },

  // --- Economics ---
  {
    name: 'Economics: RBI monetary policy text-only',
    input: {
      title: 'April_Bulletin.pdf',
      folder: '',
      text: 'The Monetary Policy Committee of the Reserve Bank of India kept the repo rate unchanged while monitoring headline CPI inflation and the fiscal deficit. Slowing global trade has widened the current account deficit, though domestic GDP growth remains resilient. Central bank liquidity management through open market operations and the cash reserve ratio continues to anchor inflation expectations.'
    },
    want: 'Economics'
  },
  {
    name: 'Economics: Classic author & title',
    input: { title: 'Thomas_Piketty_Capital_in_the_Twenty_First_Century.epub', folder: 'Downloads', text: '' },
    want: 'Economics'
  },
  {
    name: 'Economics: Trade theory & microeconomics passage',
    input: {
      title: 'Lecture_Notes_Week4.pdf',
      folder: 'New folder',
      text: 'According to comparative advantage in international trade theory, two countries benefit from specialization even when one holds an absolute advantage in every good. When tariffs or quotas distort free trade, deadweight loss arises alongside changes in price elasticity of supply and demand. Market failure from negative externalities and asymmetric information often justifies targeted subsidies.'
    },
    want: 'Economics'
  },
  {
    name: 'Economics: Amartya Sen',
    input: { title: 'Development as Freedom - Amartya Sen.pdf', folder: '', text: '' },
    want: 'Economics'
  },

  // --- Business ---
  {
    name: 'Business: Startup & SaaS passage',
    input: {
      title: 'Playbook_2026.pdf',
      folder: 'Downloads',
      text: 'Early-stage founders obsess over product-market fit before scaling customer acquisition. A healthy B2B SaaS business model tracks churn rate, lifetime value, and sales funnel conversion across quarters. Build a clear go-to-market strategy, align teams with quarterly OKRs, and refine your pitch deck before raising a Series A from venture capital firms.'
    },
    want: 'Business'
  },
  {
    name: 'Business: Classic title (Zero to One)',
    input: { title: 'Peter_Thiel-Zero_to_One_Notes_on_Startups.epub', folder: '', text: '' },
    want: 'Business'
  },
  {
    name: 'Business: Management & supply chain',
    input: {
      title: 'Operations_Handbook.pdf',
      folder: '',
      text: 'Effective operations management coordinates procurement, warehousing, and logistics across a resilient supply chain. Senior executives use Porter five forces and SWOT analysis to defend competitive advantage while human resources shapes organizational culture and performance reviews.'
    },
    want: 'Business'
  },
  {
    name: 'Business: Kotler marketing',
    input: { title: 'Marketing Management - Philip Kotler.pdf', folder: 'Books', text: '' },
    want: 'Business'
  },

  // --- Philosophy ---
  {
    name: 'Philosophy: Marcus Aurelius',
    input: { title: 'Meditations - Marcus Aurelius (Hays translation).epub', folder: '', text: '' },
    want: 'Philosophy'
  },
  {
    name: 'Philosophy: History of Western Philosophy (adversarial)',
    input: {
      title: 'A History of Western Philosophy - Bertrand Russell.pdf',
      folder: 'Books',
      text: 'From the pre-Socratics through Plato and Aristotle to Immanuel Kant and Friedrich Nietzsche, this book traces epistemology, metaphysics, and moral philosophy across the ages. Stoicism, rationalism, and empiricism reshaped how thinkers approached free will and ethics.'
    },
    want: 'Philosophy'
  },
  {
    name: 'Philosophy: Text-only epistemology & ethics',
    input: {
      title: 'Chapter_3.txt',
      folder: '',
      text: 'In moral philosophy, deontology evaluates an action by adherence to duty and the categorical imperative, whereas utilitarianism judges outcomes by aggregate welfare. Meanwhile, epistemology asks whether justified true belief suffices for knowledge, and phenomenology investigates conscious experience and intentionality from the first-person perspective.'
    },
    want: 'Philosophy'
  },
  {
    name: 'Philosophy: Unicode author (Kierkegaard)',
    input: { title: 'Søren Kierkegaard - Fear and Trembling.epub', folder: '', text: '' },
    want: 'Philosophy'
  },
  {
    name: 'Philosophy: Albert Camus',
    input: { title: 'The Myth of Sisyphus - Albert Camus.pdf', folder: '', text: '' },
    want: 'Philosophy'
  },

  // --- Psychology ---
  {
    name: 'Psychology: Kahneman title',
    input: { title: 'Thinking_Fast_and_Slow_Daniel_Kahneman.epub', folder: 'Downloads', text: '' },
    want: 'Psychology'
  },
  {
    name: 'Psychology: Cognitive biases & therapy text-only',
    input: {
      title: 'Notes_09.txt',
      folder: '',
      text: 'Cognitive behavioral therapy helps patients recognize automatic thought patterns linked to anxiety disorders and major depression. Research in social psychology demonstrates how confirmation bias, anchoring bias, and cognitive dissonance shape everyday judgment. Early attachment theory also explains how childhood trauma affects adult emotional regulation.'
    },
    want: 'Psychology'
  },
  {
    name: 'Psychology: Carl Jung & psychoanalysis',
    input: {
      title: 'Man and His Symbols - Carl Jung.pdf',
      folder: '',
      text: 'In analytical psychology, archetypes emerge from the collective unconscious and appear in dreams alongside the shadow self. Unlike classical Freudian psychoanalysis, which emphasized repression and the ego, this approach explores individuation.'
    },
    want: 'Psychology'
  },

  // --- Self-help ---
  {
    name: 'Self-help: Messy camelCase Atomic Habits',
    input: { title: 'AtomicHabits_JamesClear_v2(1).epub', folder: 'Downloads', text: '' },
    want: 'Self-help'
  },
  {
    name: 'Self-help: Productivity & habits text-only',
    input: {
      title: 'Guide_Final.pdf',
      folder: '',
      text: 'Small daily improvements compound over months when you build a consistent morning routine and use habit stacking. To overcome procrastination and reclaim laser focus, schedule blocks of deep work, silence phone notifications, and close each evening with a short gratitude journal and clear goal setting for tomorrow.'
    },
    want: 'Self-help'
  },
  {
    name: 'Self-help: Dale Carnegie',
    input: { title: 'How to Win Friends and Influence People.epub', folder: '', text: '' },
    want: 'Self-help'
  },

  // --- Science ---
  {
    name: 'Science: Brief History of Time (adversarial history-of)',
    input: {
      title: 'A Brief History of Time - Stephen Hawking.epub',
      folder: 'Books',
      text: 'General relativity describes gravity as the curvature of spacetime, while quantum mechanics governs subatomic particles. Inside a black hole, the two frameworks collide, raising deep questions about entropy, cosmology, and the Big Bang.'
    },
    want: 'Science'
  },
  {
    name: 'Science: Molecular biology text-only',
    input: {
      title: 'Unit_4_Reading.pdf',
      folder: '',
      text: 'During cellular respiration inside mitochondria, enzymes catalyze the breakdown of glucose into usable energy. In molecular biology, transcription copies DNA into mRNA so ribosomes can assemble amino acids, while natural selection acts on random mutations across generations of organisms.'
    },
    want: 'Science'
  },
  {
    name: 'Science: Chemistry & physics passage',
    input: {
      title: 'Lab_Companion.pdf',
      folder: '',
      text: 'Covalent bonds share electrons between atoms, whereas ionic bonds arise from electrostatic attraction. Thermodynamics governs whether a chemical reaction is spontaneous through changes in enthalpy and entropy, and spectroscopy reveals atomic wavelengths across the electromagnetic spectrum.'
    },
    want: 'Science'
  },
  {
    name: 'Science: Richard Feynman',
    input: { title: 'Six Easy Pieces - Richard Feynman.pdf', folder: '', text: '' },
    want: 'Science'
  },

  // --- Medicine ---
  {
    name: 'Medicine: Clinical pathology & cardiology text-only',
    input: {
      title: 'Ward_Rounds_Summary.pdf',
      folder: '',
      text: 'A 58-year-old patient presented to the emergency ward with acute chest pain, hypertension, and ST elevation on ECG suggesting myocardial infarction. Differential diagnosis included aortic aneurysm and pulmonary embolism. Initial pharmacology protocol required intravenous anticoagulants, beta-blocker dosage titration, and cardiology consultation before angiography.'
    },
    want: 'Medicine'
  },
  {
    name: 'Medicine: Siddhartha Mukherjee',
    input: { title: 'The Emperor of All Maladies - Siddhartha Mukherjee.epub', folder: '', text: '' },
    want: 'Medicine'
  },
  {
    name: 'Medicine: Atul Gawande',
    input: { title: 'Being Mortal - Atul Gawande.epub', folder: 'Downloads', text: '' },
    want: 'Medicine'
  },

  // --- Technology ---
  {
    name: 'Technology: Distributed systems text-only',
    input: {
      title: 'Architecture_Notes.md',
      folder: '',
      text: 'Modern distributed systems rely on Raft consensus, database sharding, and asynchronous replication to survive node failures without sacrificing availability. When deploying microservices inside Kubernetes and Docker containers, engineers monitor p99 latency, tune PostgreSQL indexes, and secure REST API endpoints over TLS.'
    },
    want: 'Technology'
  },
  {
    name: 'Technology: Kleppmann DDIA',
    input: { title: 'Designing_Data-Intensive_Applications_Martin_Kleppmann.pdf', folder: '', text: '' },
    want: 'Technology'
  },
  {
    name: 'Technology: C++ and compilers',
    input: {
      title: 'Effective Modern C++.pdf',
      folder: '',
      text: 'Understanding compiler optimizations, heap allocation, pointers, and multithreading concurrency prevents subtle race conditions and deadlocks in low-latency software engineering.'
    },
    want: 'Technology'
  },

  // --- Maths ---
  {
    name: 'Maths: Linear algebra & analysis text-only',
    input: {
      title: 'Problem_Set_2.pdf',
      folder: '',
      text: 'Theorem 2.4: Every symmetric real matrix is orthogonally diagonalizable, and all of its eigenvalues are real numbers. Proof: Let V be a finite-dimensional vector space equipped with an inner product. By induction on the dimension and examining the characteristic polynomial, we obtain an orthonormal basis of eigenvectors. QED.'
    },
    want: 'Maths'
  },
  {
    name: 'Maths: Rudin / Terence Tao',
    input: { title: 'Walter Rudin - Principles of Mathematical Analysis.pdf', folder: 'Books', text: '' },
    want: 'Maths'
  },
  {
    name: 'Maths: Unicode Gödel & probability',
    input: {
      title: 'Kurt Gödel and Mathematical Logic.pdf',
      folder: '',
      text: 'Incompleteness theorems show that no consistent axiomatic system capable of expressing elementary number theory can prove every true statement within its own axioms.'
    },
    want: 'Maths'
  },

  // --- History ---
  {
    name: 'History: Sapiens',
    input: { title: 'Sapiens - Yuval Noah Harari.epub', folder: 'Downloads', text: '' },
    want: 'History'
  },
  {
    name: 'History: Indian history text-only',
    input: {
      title: 'Chapter_07.pdf',
      folder: '',
      text: 'Following the decline of the Mughal Empire in the eighteenth century, regional powers such as the Marathas and the Nawabs of Bengal contested territory while the East India Company expanded its garrisons. After the uprising of 1857, the British Raj reorganized administration, setting the stage for the Indian independence movement and ultimately the Partition of India in 1947.'
    },
    want: 'History'
  },
  {
    name: 'History: Ramachandra Guha',
    input: { title: 'India After Gandhi - Ramachandra Guha.epub', folder: '', text: '' },
    want: 'History'
  },
  {
    name: 'History: Ancient Rome & Silk Road',
    input: {
      title: 'Empires of the Ancient World.pdf',
      folder: '',
      text: 'Archaeological excavations along the Silk Road reveal how merchants linked the Han Dynasty with the Roman Empire. Chronicles and inscriptions from antiquity document conquests, treaties, and the eventual collapse of the Byzantine frontier.'
    },
    want: 'History'
  },

  // --- Politics and law ---
  {
    name: 'Politics and law: UPSC Indian Polity',
    input: {
      title: 'M_Laxmikanth_Indian_Polity_7th_Ed_OCR.pdf',
      folder: 'Downloads',
      text: 'The Constitution of India establishes a parliamentary system with Lok Sabha and Rajya Sabha, separation of powers, and an independent Supreme Court exercising judicial review. Fundamental Rights, Directive Principles of State Policy, and Panchayati Raj institutions form key topics for UPSC civil services.'
    },
    want: 'Politics and law'
  },
  {
    name: 'Politics and law: Kautilya Arthashastra',
    input: { title: 'Kautilya - The Arthashastra.epub', folder: '', text: '' },
    want: 'Politics and law'
  },
  {
    name: 'Politics and law: Courtroom & statute text-only',
    input: {
      title: 'Case_Brief_14.pdf',
      folder: '',
      text: 'The petitioner filed a writ of habeas corpus before the High Court challenging preventive detention under the statute. Counsel for the plaintiff cited constitutional law precedents, arguing that the administrative tribunal exceeded its jurisdiction and violated principles of natural justice before the bench delivered its verdict.'
    },
    want: 'Politics and law'
  },
  {
    name: 'Politics and law: Geopolitics & IR',
    input: {
      title: 'World Order - Henry Kissinger.epub',
      folder: '',
      text: 'Westphalian sovereignty, diplomatic alliances, nuclear deterrence, and sanctions continue to shape foreign policy and international relations among great powers.'
    },
    want: 'Politics and law'
  },

  // --- Religion ---
  {
    name: 'Religion: Bhagavad Gita',
    input: { title: 'The Bhagavad Gita (Easwaran).epub', folder: '', text: '' },
    want: 'Religion'
  },
  {
    name: 'Religion: Unicode Śaṅkara & Upanishads',
    input: {
      title: 'Śaṅkara on the Principal Upanishads.pdf',
      folder: '',
      text: 'In Advaita Vedanta, liberation or moksha is realized through jnana, discerning the non-dual identity of Atman and Brahman beyond maya. The commentary draws on Vedic scripture, dharma, and contemplative sadhana.'
    },
    want: 'Religion'
  },
  {
    name: 'Religion: Quran & Islamic theology',
    input: {
      title: 'Understanding the Quran and Hadith.pdf',
      folder: '',
      text: 'Classical tafsir interprets verses of the Quran alongside the Sunnah, guiding daily prayer, fasting during Ramadan, and jurisprudence in Islamic theology.'
    },
    want: 'Religion'
  },
  {
    name: 'Religion: Bible & Christian theology',
    input: {
      title: 'Mere Christianity - C. S. Lewis.epub',
      folder: '',
      text: 'Drawing on the New Testament Gospels and early church liturgy, the sermons explore grace, salvation, forgiveness of sin, and faith in the Creator.'
    },
    want: 'Religion'
  },

  // --- Fiction ---
  {
    name: 'Fiction: Dostoevsky title',
    input: { title: 'Crime_and_Punishment_Fyodor_Dostoevsky.epub', folder: 'Downloads', text: '' },
    want: 'Fiction'
  },
  {
    name: 'Fiction: Premchand Godan',
    input: { title: 'Godan - Munshi Premchand.epub', folder: '', text: '' },
    want: 'Fiction'
  },
  {
    name: 'Fiction: Tagore Gitanjali',
    input: { title: 'Gitanjali - Rabindranath Tagore.pdf', folder: '', text: '' },
    want: 'Fiction'
  },
  {
    name: 'Fiction: George Orwell',
    input: { title: 'Animal Farm - George Orwell.epub', folder: '', text: '' },
    want: 'Fiction'
  },
  {
    name: 'Fiction adversarial: A novel about a banker',
    input: {
      title: 'The Quiet Cashier.epub',
      folder: 'Books',
      text: `Chapter One

The rain tapped steadily against the tall glass windows of the old bank on Horniman Circle. Arjun closed his leather ledger and rubbed his tired eyes.

"You are still here after seven?" Meera asked from the doorway, holding a dripping umbrella.

"Just finishing the last column," he replied, glancing at the clock above the teller counter. "Mr. Mehta wants the branch tally before morning."

"You give this bank your whole life, and it barely remembers your name," she whispered, stepping into the dim corridor.

He sighed and locked the heavy brass drawer. "Maybe tonight we skip the train and walk by the sea," he murmured, reaching for his coat.

She smiled faintly in the twilight. "Come on then, before the watchman bolts the gate."`
    },
    want: 'Fiction'
  },

  // --- Research papers ---
  {
    name: 'Research papers: Economics working paper (adversarial)',
    input: {
      title: 'Monetary_Transmission_in_Emerging_Markets.pdf',
      folder: 'Downloads',
      text: `NBER Working Paper No. 31482
Department of Economics, University of Chicago
Email: author@uchicago.edu

Abstract
We examine the transmission of central bank policy shocks to inflation and GDP growth across eighteen emerging economies using high-frequency identification. Our empirical results show that exchange rate pass-through amplifies monetary tightening.

Keywords: Monetary policy, Inflation, Exchange rates, Emerging markets.
JEL Classification: E52, F41.

1. Introduction
A large literature studies monetary transmission (Bernanke et al., 2005; Gali and Monacelli, 2008). In this paper, we construct a panel dataset covering 2000-2024 and run robustness checks across inflation-targeting regimes.

References
Bernanke, B., Boivin, J., & Eliasz, P. (2005). Measuring the effects of monetary policy. Quarterly Journal of Economics, Vol. 120, No. 1, pp. 387-422.`
    },
    want: 'Research papers'
  },
  {
    name: 'Research papers: Finance SSRN paper (adversarial)',
    input: {
      title: 'SSRN-id4512890_options_volatility.pdf',
      folder: '',
      text: `Abstract: This paper investigates option-implied volatility skew and equity return predictability on the National Stock Exchange of India. Using daily Nifty options data, we find significant alpha after transaction costs.

1. Introduction
Prior studies (Fama and French, 2015; Bali et al., 2019) document cross-sectional anomalies in derivative markets.

2. Methodology
We estimate risk-neutral skewness and conduct robustness checks.

References
Fama, E., & French, K. (2015). Journal of Financial Economics, Vol. 116, No. 1.`
    },
    want: 'Research papers'
  },
  {
    name: 'Research papers: arXiv ID in filename + Abstract',
    input: {
      title: '2304.01234v2.pdf',
      folder: 'Downloads',
      text: `Sparse Attention for Long-Context Language Models

Abstract
We propose a linear-time attention mechanism that scales transformer inference to 128k tokens on a single GPU without degrading perplexity.`
    },
    want: 'Research papers'
  },
  {
    name: 'Research papers: DOI in filename + Abstract',
    input: {
      title: '10.1093_qje_qjaa012.pdf',
      folder: '',
      text: `Abstract
This paper analyzes long-run intergenerational mobility using newly digitized census records.`
    },
    want: 'Research papers'
  },
  {
    name: 'Research papers: Web article must NEVER go to Research papers (adversarial)',
    input: {
      title: 'Why Transformer Attention Scales Well',
      folder: 'Articles',
      article: true,
      text: `Abstract: A plain-English walkthrough of self-attention and neural networks.
Keywords: machine learning, transformers, deep learning, Python, GPU.
1. Introduction
As Vaswani et al. (2017) showed at Google Research, distributed systems and machine learning compilers make language models fast. In this blog post we implement multi-head attention in Python and PyTorch.`
    },
    want: 'Technology'
  },

  // --- Folder-only & generic folder cases ---
  {
    name: 'Folder-only: Philosophy',
    input: { title: 'scan0042.pdf', folder: 'Philosophy', text: '' },
    want: 'Philosophy'
  },
  {
    name: 'Folder-only: finance books',
    input: { title: 'IMG_20260412.pdf', folder: 'Downloads/finance books', text: '' },
    want: 'Finance'
  },
  {
    name: 'Folder-only: Research papers',
    input: { title: 'untitled_2.pdf', folder: 'Research papers', text: '' },
    want: 'Research papers'
  },
  {
    name: 'Folder-only: Research papers ignored when article=true',
    input: { title: 'untitled_2', folder: 'Research papers', text: '', article: true },
    want: null
  },
  {
    name: 'Generic folder does not decide: Downloads',
    input: { title: 'scan0012.pdf', folder: 'Downloads', text: '' },
    want: null
  },
  {
    name: 'Generic folder does not decide: New folder',
    input: { title: 'Document.pdf', folder: 'Documents/New folder (2)', text: '' },
    want: null
  },

  // --- Ambiguous / Non-subject cases that MUST return null ---
  {
    name: 'Null: empty object',
    input: {},
    want: null
  },
  {
    name: 'Null: undefined argument',
    input: undefined,
    want: null
  },
  {
    name: 'Null: scan0012',
    input: { title: 'scan0012', folder: '', text: '' },
    want: null
  },
  {
    name: 'Null: Document',
    input: { title: 'Document', folder: 'Books', text: '' },
    want: null
  },
  {
    name: 'Null: Restaurant menu',
    input: {
      title: 'Bistro_Menu_2026.pdf',
      folder: 'Downloads',
      text: 'STARTERS: Crispy Lotus Stem Rs 320, Paneer Tikka Rs 380, Tomato Basil Soup Rs 240. MAINS: Dal Makhani Rs 410, Butter Garlic Naan Rs 95, Wood-Fired Margherita Pizza Rs 520. DESSERTS: Tiramisu Rs 340, Gulab Jamun with Vanilla Ice Cream Rs 220. Service charge optional.'
    },
    want: null
  },
  {
    name: 'Null: Train ticket (IRCTC)',
    input: {
      title: 'E_Ticket_PNR_4829103847.pdf',
      folder: 'Downloads',
      text: 'IRCTC Electronic Reservation Slip. Train No: 12952 Mumbai Rajdhani Express. Boarding: New Delhi (NDLS) 16:55 -> Arrival: Mumbai Central (MMCT) 08:35. Coach: A2, Berth: 14 Lower, Class: 2A. Passenger: A. Sharma, Status: CNF. Total Fare: Rs 3,145. Carry valid photo ID during journey.'
    },
    want: null
  },
  {
    name: 'Null: River bank passage (ambiguous word bank)',
    input: {
      title: 'Sunday_Walk.txt',
      folder: '',
      text: 'We sat quietly on the muddy river bank watching the current bend past the reeds. A kingfisher perched on a low branch, waiting with great interest for a silver minnow to rise near the opposite bank. By dusk the water turned amber and we walked back along the path.'
    },
    want: null
  },
  {
    name: 'Null: Cookbook (ambiguous word stock)',
    input: {
      title: 'Everyday_Home_Cooking.epub',
      folder: 'Books',
      text: 'Warm two tablespoons of olive oil in a heavy saucepan over medium heat. Add chopped onions, garlic, and celery, sweating gently for six minutes. Pour in four cups of homemade chicken stock, add a bay leaf, and let the soup simmer uncovered for twenty minutes before seasoning with black pepper and fresh coriander.'
    },
    want: null
  },
  {
    name: 'Null: Single word repeated 200 times (repeat cap + distinct terms)',
    input: {
      title: 'Test.txt',
      folder: '',
      text: Array(200).fill('valuation').join(' ')
    },
    want: null
  },
  {
    name: 'Null: Long 12k neutral text with one stray finance mention',
    input: {
      title: 'Trip_Diary.txt',
      folder: 'Downloads',
      text: ('We drove past the pine forests, stopped for hot tea by the roadside stall, packed our jackets, and watched clouds drift over the valley. ').repeat(85) + 'Later someone mentioned mutual fund paperwork at home.'
    },
    want: null
  },
  {
    name: 'Null: Electricity bill march (bills are not law)',
    input: { title: 'Electricity bill march', folder: 'Downloads', text: '' },
    want: null
  },
  {
    name: 'Null: Tax invoice',
    input: { title: 'Tax Invoice 2026-04.pdf', folder: 'Downloads', text: 'Invoice total Rs 4,500' },
    want: null
  },
  {
    name: 'Null: Payment receipt',
    input: { title: 'Payment_Receipt_8821.pdf', folder: '', text: 'Received with thanks' },
    want: null
  },
  {
    name: 'Finance: CFA Level 1 Notes',
    input: { title: 'CFA Level 1 Notes', folder: 'Downloads', text: '' },
    want: 'Finance'
  },
  {
    name: 'Medicine: Web article on hypertension & diabetes',
    input: {
      title: 'Understanding Blood Pressure Readings',
      folder: 'Articles',
      article: true,
      text: 'Clinicians monitor systolic and diastolic hypertension alongside diabetes mellitus and cholesterol panels. Early screening, dietary adjustments, and appropriate medication dosage reduce the risk of stroke and myocardial infarction.'
    },
    want: 'Medicine'
  }
];

const AMBIGUOUS = ['bank', 'stock', 'interest', 'will', 'reason', 'cell', 'power', 'program', 'market', 'state', 'spirit', 'character', 'model', 'return', 'bond', 'capital'];
for (const w of AMBIGUOUS) {
  cases.push({ name: `Null: ambiguous single word "${w}" alone`, input: { title: w, folder: '', text: `${w} ${w} ${w}` }, want: null });
}

let failed = 0;

// 1. Check SHELVES export
if (SHELVES.length !== EXPECTED_SHELVES.length || SHELVES.some((s, i) => s !== EXPECTED_SHELVES[i])) {
  console.log('FAIL: SHELVES export mismatch:', SHELVES);
  failed++;
}

// 2. Run classification cases
for (const c of cases) {
  const got = shelfFor(c.input);
  if (got !== c.want) {
    console.log(`FAIL [${c.name}]: expected ${JSON.stringify(c.want)}, got ${JSON.stringify(got)}`);
    failed++;
  }
}

// 3. Speed check: 12,000-character realistic text in under 10 ms once warm
const basePara = 'Before allocating capital into equities or fixed income instruments, an analyst studies the balance sheet, cash flow statement, EBITDA margins, and long-term return on equity. Regulatory filings with SEBI and quarterly earnings calls reveal working capital discipline, debt covenants, and dividend payout sustainability across business cycles. ';
const bigText = basePara.repeat(Math.ceil(12000 / basePara.length)).slice(0, 12000);
for (let i = 0; i < 5; i++) shelfFor({ title: 'Report.pdf', folder: 'Downloads', text: bigText });
const runs = 25;
const t0 = performance.now();
let lastRes = null;
for (let i = 0; i < runs; i++) lastRes = shelfFor({ title: 'Report.pdf', folder: 'Downloads', text: bigText });
const avgMs = (performance.now() - t0) / runs;
if (lastRes !== 'Finance') {
  console.log(`FAIL [Speed test classification]: expected "Finance", got ${JSON.stringify(lastRes)}`);
  failed++;
}
if (avgMs >= 10) {
  console.log(`FAIL [Speed test]: 12,000 chars took ${avgMs.toFixed(2)} ms (limit 10 ms)`);
  failed++;
}

console.log(`Ran ${cases.length} cases + SHELVES + speed check (${avgMs.toFixed(2)} ms / 12k chars). Failures: ${failed}`);
if (failed > 0) {
  console.log('RESULT FAIL');
  process.exit(1);
}
console.log('RESULT PASS');
