import {
  SHELVES, BOOK_SHELVES, TOPICS, PAPER_FIELDS, PAPER_TOPICS, DOC_TYPES,
  RULE_VERSION, shelfFor, classify, classifyKind, mapSubjects, lookupOnline, isMissed, canLookupOnline
} from '../assets/www/sorter.js';
import { kindOf, isBook, categoryOf } from '../assets/www/kinds.js';

const REQUIRED_SHELVES = [
  'Finance', 'Economics', 'Business', 'Philosophy', 'Psychology', 'Self-help',
  'Science', 'Medicine', 'Health and fitness', 'Technology', 'Programming and AI',
  'Engineering', 'Maths', 'History', 'Biography', 'Politics', 'Law', 'Religion',
  'Fiction', 'Poetry', 'Comics', 'Children', 'Art and design', 'Music', 'Travel',
  'Cooking', 'Nature', 'Sports', 'Parenting and relationships', 'Education and exams',
  'Language and writing', 'Research papers'
];

// --- Core & adversarial shelf cases ---
const cases = [
  { name: 'Messy filename: Intelligent Investor', input: { title: '978-0-14_graham-intelligent_investor_FINAL(2).pdf', folder: 'Downloads', text: '' }, want: 'Finance', topic: 'Investing' },
  {
    name: 'Finance text-only: Indian equity & Nifty options',
    input: {
      title: 'Document.pdf', folder: 'Documents',
      text: 'Before deploying capital into Nifty weekly options, review your brokerage ledger carefully. A disciplined trader sizes every position using stop loss levels and checks implied volatility against historical drawdown. When evaluating midcap companies listed on the NSE and BSE, compare ROCE, free cash flow, and price to earnings ratios alongside SEBI disclosure filings.'
    },
    want: 'Finance', topic: 'Options and trading'
  },
  { name: 'Finance: Damodaran valuation title', input: { title: 'Aswath Damodaran - The Little Book of Valuation.epub', folder: 'Books', text: '' }, want: 'Finance', topic: 'Valuation' },
  {
    name: 'Finance textbook mentioning abstract (adversarial)',
    input: {
      title: 'Corporate Finance Theory and Practice 4th Edition.pdf', folder: 'Books', pages: 480,
      text: 'Table of Contents. Chapter 1: Introduction to Valuation. ISBN 978-0-470-12345-6. All rights reserved. No part of this book may be reproduced. Students often treat discounted cash flow as an abstract exercise, yet estimating WACC, cost of capital, and terminal free cash flow is the core of corporate finance. We examine balance sheets, capital structure, dividend policy, and Black-Scholes option pricing.'
    },
    want: 'Finance'
  },
  {
    name: 'Economics: RBI monetary policy text-only',
    input: {
      title: 'April_Bulletin.pdf', folder: '',
      text: 'The Monetary Policy Committee of the Reserve Bank of India kept the repo rate unchanged while monitoring headline CPI inflation and the fiscal deficit. Slowing global trade has widened the current account deficit, though domestic GDP growth remains resilient. Central bank liquidity management through open market operations and the cash reserve ratio continues to anchor inflation expectations.'
    },
    want: 'Economics', topic: 'Macroeconomics'
  },
  { name: 'Economics: Classic author & title', input: { title: 'Thomas_Piketty_Capital_in_the_Twenty_First_Century.epub', folder: 'Downloads', text: '' }, want: 'Economics', topic: 'Economic history' },
  {
    name: 'Economics: Trade theory & microeconomics passage',
    input: {
      title: 'Trade_Chapter.pdf', folder: 'New folder',
      text: 'According to comparative advantage in international trade theory, two countries benefit from specialization even when one holds an absolute advantage in every good. When tariffs or quotas distort free trade, deadweight loss arises alongside changes in price elasticity of supply and demand. Market failure from negative externalities and asymmetric information often justifies targeted subsidies.'
    },
    want: 'Economics'
  },
  { name: 'Economics: Amartya Sen', input: { title: 'Development as Freedom - Amartya Sen.pdf', folder: '', text: '' }, want: 'Economics', topic: 'Development' },
  {
    name: 'Business: Startup & SaaS passage',
    input: {
      title: 'Playbook_2026.pdf', folder: 'Downloads',
      text: 'Early-stage founders obsess over product-market fit before scaling customer acquisition. A healthy B2B SaaS business model tracks churn rate, lifetime value, and sales funnel conversion across quarters. Build a clear go-to-market strategy, align teams with quarterly OKRs, and refine your pitch before raising a Series A from venture capital firms.'
    },
    want: 'Business', topic: 'Startups'
  },
  { name: 'Business: Zero to One', input: { title: 'Peter_Thiel-Zero_to_One_Notes_on_Startups.epub', folder: '', text: '' }, want: 'Business', topic: 'Startups' },
  { name: 'Business: Kotler marketing', input: { title: 'Marketing Management - Philip Kotler.pdf', folder: 'Books', text: '' }, want: 'Business', topic: 'Marketing' },
  { name: 'Philosophy: Marcus Aurelius', input: { title: 'Meditations - Marcus Aurelius (Hays translation).epub', folder: '', text: '' }, want: 'Philosophy', topic: 'Stoicism' },
  {
    name: 'Philosophy: History of Western Philosophy (adversarial)',
    input: {
      title: 'A History of Western Philosophy - Bertrand Russell.pdf', folder: 'Books',
      text: 'From the pre-Socratics through Plato and Aristotle to Immanuel Kant and Friedrich Nietzsche, this book traces epistemology, metaphysics, and moral philosophy across the ages.'
    },
    want: 'Philosophy'
  },
  { name: 'Philosophy: Unicode author (Kierkegaard)', input: { title: 'Søren Kierkegaard - Fear and Trembling.epub', folder: '', text: '' }, want: 'Philosophy', topic: 'Existentialism' },
  { name: 'Philosophy: Albert Camus', input: { title: 'The Myth of Sisyphus - Albert Camus.pdf', folder: '', text: '' }, want: 'Philosophy', topic: 'Existentialism' },
  { name: 'Psychology: Kahneman title', input: { title: 'Thinking_Fast_and_Slow_Daniel_Kahneman.epub', folder: 'Downloads', text: '' }, want: 'Psychology', topic: 'Cognitive' },
  { name: 'Self-help: Messy camelCase Atomic Habits', input: { title: 'AtomicHabits_JamesClear_v2(1).epub', folder: 'Downloads', text: '' }, want: 'Self-help', topic: 'Habits' },
  { name: 'Self-help: Dale Carnegie', input: { title: 'How to Win Friends and Influence People.epub', folder: '', text: '' }, want: 'Self-help', topic: 'Communication' },
  {
    name: 'Science: Brief History of Time (adversarial history-of)',
    input: {
      title: 'A Brief History of Time - Stephen Hawking.epub', folder: 'Books',
      text: 'General relativity describes gravity as the curvature of spacetime, while quantum mechanics governs subatomic particles. Inside a black hole, the two frameworks collide, raising deep questions about entropy, cosmology, and the Big Bang.'
    },
    want: 'Science'
  },
  { name: 'Science: Richard Feynman', input: { title: 'Six Easy Pieces - Richard Feynman.pdf', folder: '', text: '' }, want: 'Science', topic: 'Physics' },
  { name: 'Medicine: Siddhartha Mukherjee', input: { title: 'The Emperor of All Maladies - Siddhartha Mukherjee.epub', folder: '', text: '' }, want: 'Medicine', topic: 'Oncology' },
  { name: 'Medicine: Atul Gawande', input: { title: 'Being Mortal - Atul Gawande.epub', folder: 'Downloads', text: '' }, want: 'Medicine', topic: 'Medical stories' },
  { name: 'Programming and AI: Kleppmann DDIA', input: { title: 'Designing_Data-Intensive_Applications_Martin_Kleppmann.pdf', folder: '', text: '' }, want: 'Programming and AI', topic: 'Systems and databases' },
  { name: 'Programming and AI: C++ and compilers', input: { title: 'Effective Modern C++.pdf', folder: '', text: 'Understanding compiler optimizations, heap allocation, pointers, and multithreading concurrency prevents subtle race conditions and deadlocks in low-latency software engineering.' }, want: 'Programming and AI' },
  { name: 'Maths: Rudin', input: { title: 'Walter Rudin - Principles of Mathematical Analysis.pdf', folder: 'Books', text: '' }, want: 'Maths', topic: 'Calculus and analysis' },
  { name: 'History: Sapiens', input: { title: 'Sapiens - Yuval Noah Harari.epub', folder: 'Downloads', text: '' }, want: 'History', topic: 'World history' },
  { name: 'History: Ramachandra Guha', input: { title: 'India After Gandhi - Ramachandra Guha.epub', folder: '', text: '' }, want: 'History', topic: 'Indian history' },
  { name: 'Politics: Indian Polity', input: { title: 'M_Laxmikanth_Indian_Polity_7th_Ed.pdf', folder: 'Downloads', text: '' }, want: 'Politics', topic: 'Indian polity' },
  { name: 'Politics: Kautilya Arthashastra', input: { title: 'Kautilya - The Arthashastra.epub', folder: '', text: '' }, want: 'Politics', topic: 'Political theory' },
  { name: 'Law: Courtroom & statute text-only', input: { title: 'Case_Brief_14.pdf', folder: '', text: 'The petitioner filed a writ of habeas corpus before the High Court challenging preventive detention under the statute. Counsel for the plaintiff cited constitutional law precedents, arguing that the administrative tribunal exceeded its jurisdiction before the bench delivered its verdict.' }, want: 'Law', topic: 'Constitutional law' },
  { name: 'Religion: Bhagavad Gita', input: { title: 'The Bhagavad Gita (Easwaran).epub', folder: '', text: '' }, want: 'Religion', topic: 'Hinduism' },
  { name: 'Religion: Mere Christianity', input: { title: 'Mere Christianity - C. S. Lewis.epub', folder: '', text: '' }, want: 'Religion', topic: 'Christianity' },
  { name: 'Fiction: Dostoevsky', input: { title: 'Crime_and_Punishment_Fyodor_Dostoevsky.epub', folder: 'Downloads', text: '' }, want: 'Fiction', topic: 'Classics' },
  { name: 'Poetry: Tagore Gitanjali', input: { title: 'Gitanjali - Rabindranath Tagore.pdf', folder: '', text: '' }, want: 'Poetry', topic: 'Indian poetry' },
  {
    name: 'Fiction adversarial: A novel about a banker',
    input: {
      title: 'The Quiet Cashier.epub', folder: 'Books', epub: true,
      text: `Chapter One\nThe rain tapped steadily against the tall glass windows of the old bank on Horniman Circle. Arjun closed his leather ledger and rubbed his tired eyes.\n"You are still here after seven?" Meera asked from the doorway, holding a dripping umbrella.\n"Just finishing the last column," he replied, glancing at the clock above the teller counter.\n"You give this bank your whole life, and it barely remembers your name," she whispered, stepping into the dim corridor.\nHe sighed and locked the heavy brass drawer. "Maybe tonight we skip the train and walk by the sea," he murmured, reaching for his coat.`
    },
    want: 'Fiction'
  },
  {
    name: 'Web article must NEVER go to Research papers (adversarial)',
    input: {
      title: 'Why Transformer Attention Scales Well', folder: 'Articles', article: true,
      text: 'Abstract: A plain-English walkthrough of self-attention and neural networks. Keywords: machine learning, transformers, deep learning, Python, GPU. 1. Introduction. As Vaswani et al. (2017) showed, distributed systems and machine learning compilers make language models fast.'
    },
    want: 'Programming and AI', topic: 'AI and ML'
  },
  // Folder-only & null cases
  { name: 'Folder-only: Philosophy', input: { title: 'scan0042.pdf', folder: 'Philosophy', text: '' }, want: 'Philosophy' },
  { name: 'Folder-only: finance books', input: { title: 'IMG_20260412.pdf', folder: 'Downloads/finance books', text: '' }, want: 'Finance' },
  { name: 'Folder-only: Research papers', input: { title: 'untitled_2.pdf', folder: 'Research papers', text: '' }, want: 'Research papers' },
  { name: 'Folder-only: Research papers ignored when article=true', input: { title: 'untitled_2', folder: 'Research papers', text: '', article: true }, want: null },
  { name: 'Generic folder does not decide: Downloads', input: { title: 'scan0012.pdf', folder: 'Downloads', text: '' }, want: null },
  { name: 'Null: empty object', input: {}, want: null },
  { name: 'Null: undefined argument', input: undefined, want: null },
  { name: 'Null: scan0012', input: { title: 'scan0012', folder: '', text: '' }, want: null },
  { name: 'Null: Electricity bill march', input: { title: 'Electricity bill march', folder: 'Downloads', text: '' }, want: null },
  { name: 'Null: Tax invoice', input: { title: 'Tax Invoice 2026-04.pdf', folder: 'Downloads', text: 'Invoice total Rs 4,500' }, want: null },
  { name: 'Null: Payment receipt', input: { title: 'Payment_Receipt_8821.pdf', folder: '', text: 'Received with thanks' }, want: null },
  { name: 'Null: Single word repeated 200 times', input: { title: 'Test.txt', folder: '', text: Array(200).fill('valuation').join(' ') }, want: null },
  { name: 'Null: Frozen Assets title only does not hijack to Children', input: { title: 'Frozen Assets', folder: '', text: '' }, want: null },
  { name: 'Null: Long 12k neutral text with one stray finance mention', input: { title: 'Trip_Diary.txt', folder: 'Downloads', text: ('We drove past the pine forests, stopped for hot tea by the roadside stall, packed our jackets, and watched clouds drift over the valley. ').repeat(85) + 'Later someone mentioned mutual fund paperwork at home.' }, want: null }
];

// --- 125+ real book titles covering every shelf, main topics, and tricky cases ---
const REAL_TITLES = [
  // v4: landmark titles and authors that used to land in General reading
  ['Maps of Meaning.pdf', 'Philosophy'],
  ['Maps of Meaning - Jordan B. Peterson.epub', 'Philosophy'],
  ['Maps of Meaning Jordan Peterson.pdf', 'Philosophy'],
  ['Maps of Meaning by Jordan Peterson.pdf', 'Philosophy'],
  ['Maps_of_Meaning_The_Architecture_of_Belief.pdf', 'Philosophy'],
  ['Jordan B. Peterson - Maps of Meaning_ The Architecture of Belief.pdf', 'Philosophy'],
  ['12 Rules for Life - Jordan Peterson.epub', 'Philosophy'],
  ['12 Rules for Life: An Antidote to Chaos.epub', 'Philosophy'],
  ['Beyond Order.epub', 'Philosophy'],
  ['Waking Up - Sam Harris.epub', 'Philosophy'],
  ['The Way of Zen - Alan Watts.epub', 'Philosophy', 'Eastern'],
  ['Freedom from the Known - Krishnamurti.pdf', 'Philosophy', 'Eastern'],
  ['The Burnout Society - Byung-Chul Han.pdf', 'Philosophy'],
  ['The Master and His Emissary - Iain McGilchrist.epub', 'Psychology'],
  ['Behave.epub', 'Psychology', 'Neuroscience'],
  ['The Anxious Generation - Jonathan Haidt.epub', 'Psychology', 'Social'],
  ['Man and His Symbols - Carl Jung.pdf', 'Psychology', 'Psychoanalysis'],
  ['Mans Search for Meaning - Viktor Frankl.epub', 'Psychology'],
  ['Man\u2019s Search for Meaning.epub', 'Psychology'],
  ['Man_s Search for Meaning.epub', 'Psychology'],
  ['The Almanack of Naval Ravikant.epub', 'Finance'],
  ['Coffee Can Investing - Saurabh Mukherjea.pdf', 'Finance', 'Investing'],
  ["Let's Talk Mutual Funds - Monika Halan.epub", 'Finance'],
  ["Poor Charlie's Almanack.pdf", 'Finance', 'Investing'],
  ['Antifragile - Nassim Taleb.epub', 'Finance'],
  ['Skin in the Game.epub', 'Finance'],
  ['Same as Ever - Morgan Housel.epub', 'Finance'],
  ['Principles: Life and Work.epub', 'Finance'],
  ['Principles - Ray Dalio.epub', 'Finance'],
  ['The Big Short - Michael Lewis.epub', 'Finance'],
  ['The Anarchy - William Dalrymple.epub', 'History', 'Indian history'],
  ['The Anarchy.epub', 'History', 'Indian history'],
  ['Land of the Seven Rivers - Sanjeev Sanyal.epub', 'History', 'Indian history'],
  ['Homo Deus - Yuval Noah Harari.epub', 'History'],
  ['Nexus.epub', 'History'],
  ['Nexus Nexus.epub', 'History'],
  ['The Gene The Gene.epub', 'Medicine'],
  ['Maps of Meaning Maps of Meaning.pdf', 'Philosophy'],
  ['The Gene - Siddhartha Mukherjee.epub', 'Medicine'],
  ['Outlive - Peter Attia.epub', 'Health and fitness'],
  ['Breakout Nations - Ruchir Sharma.epub', 'Economics'],
  ['The Immortals of Meluha - Amish Tripathi.epub', 'Fiction', 'Fantasy'],
  ['The Bhagavad Gita - Eknath Easwaran.epub', 'Religion', 'Hinduism'],
  ['Prisoners of Geography - Tim Marshall.epub', 'Politics', 'Geopolitics'],
  // everyday-word titles must not hijack other books
  ['Principles of Economics - N. Gregory Mankiw.pdf', 'Economics'],
  ['Principles - Mankiw.pdf', 'Economics'],
  ['Principles of Physics.pdf', 'Science'],
  ['Principles: Microeconomics.pdf', 'Economics'],
  ['Mapping the World.pdf', null],
  ['Nexus 7 Setup.pdf', null],

  // Tricky titles explicitly requested
  ['The Psychology of Money - Morgan Housel.epub', 'Finance', 'Personal finance'],
  ['Freakonomics - Steven Levitt and Stephen Dubner.epub', 'Economics', 'Behavioral economics'],
  ['The Art of War - Sun Tzu.epub', 'History', 'Military'],
  ['Sapiens: A Brief History of Humankind - Yuval Noah Harari.epub', 'History', 'World history'],
  ['Thinking, Fast and Slow - Daniel Kahneman.epub', 'Psychology', 'Cognitive'],
  ['The Goal: A Process of Ongoing Improvement - Eliyahu Goldratt.pdf', 'Business', 'Operations'],
  ['Zen and the Art of Motorcycle Maintenance - Robert Pirsig.epub', 'Philosophy', 'Metaphysics'],
  ['Cooking for Geeks - Jeff Potter.epub', 'Cooking', 'Food science'],
  ['Alice in Wonderland - Lewis Carroll.epub', 'Children', 'Fairy tales'],

  // Finance (all topics)
  ['Security Analysis - Benjamin Graham.pdf', 'Finance', 'Investing'],
  ['One Up On Wall Street - Peter Lynch.epub', 'Finance', 'Investing'],
  ['Common Stocks and Uncommon Profits - Philip Fisher.epub', 'Finance', 'Investing'],
  ['Coffee Can Investing - Saurabh Mukherjea.epub', 'Finance', 'Investing'],
  ['Option Volatility and Pricing - Sheldon Natenberg.pdf', 'Finance', 'Options and trading'],
  ['Options, Futures, and Other Derivatives - John C. Hull.pdf', 'Finance', 'Options and trading'],
  ['Fooled by Randomness - Nassim Nicholas Taleb.epub', 'Finance', 'Options and trading'],
  ['Market Wizards - Jack Schwager.epub', 'Finance', 'Options and trading'],
  ['Reminiscences of a Stock Operator - Edwin Lefevre.epub', 'Finance', 'Options and trading'],
  ['Investment Valuation - Aswath Damodaran.pdf', 'Finance', 'Valuation'],
  ['Financial Accounting for Managers - IFRS and GAAP.pdf', 'Finance', 'Accounting'],
  ['Rich Dad Poor Dad - Robert Kiyosaki.epub', 'Finance', 'Personal finance'],
  ['Lets Talk Money - Monika Halan.epub', 'Finance', 'Personal finance'],
  ['Investment Banking: Valuation and Credit Risk.pdf', 'Finance', 'Banking'],
  ['Corporate Finance and Capital Structure.pdf', 'Finance', 'Corporate finance'],
  ['Mastering Bitcoin and Cryptocurrencies.pdf', 'Finance', 'Crypto'],

  // Economics
  ['The Wealth of Nations - Adam Smith.epub', 'Economics', 'Economic history'],
  ['Das Kapital - Karl Marx.epub', 'Economics', 'Economic history'],
  ['The General Theory of Employment, Interest and Money - John Maynard Keynes.pdf', 'Economics', 'Macroeconomics'],
  ['The Road to Serfdom - Friedrich Hayek.epub', 'Economics', 'Macroeconomics'],
  ['Poor Economics - Abhijit Banerjee and Esther Duflo.epub', 'Economics', 'Development'],
  ['Why Nations Fail - Daron Acemoglu and James Robinson.epub', 'Economics', 'Development'],
  ['Misbehaving: Behavioral Economics - Richard Thaler.epub', 'Economics', 'Behavioral economics'],
  ['International Trade Theory and Tariffs.pdf', 'Economics', 'Trade and policy'],

  // Business
  ['The Lean Startup - Eric Ries.epub', 'Business', 'Startups'],
  ['The Hard Thing About Hard Things - Ben Horowitz.epub', 'Business', 'Startups'],
  ['Crossing the Chasm - Geoffrey Moore.epub', 'Business', 'Startups'],
  ['The Effective Executive - Peter Drucker.epub', 'Business', 'Management'],
  ['High Output Management - Andy Grove.epub', 'Business', 'Management'],
  ['Measure What Matters - John Doerr.epub', 'Business', 'Management'],
  ['Good to Great - Jim Collins.epub', 'Business', 'Strategy'],
  ['The Innovators Dilemma - Clayton Christensen.epub', 'Business', 'Strategy'],
  ['Blue Ocean Strategy.epub', 'Business', 'Strategy'],
  ['Never Split the Difference - Chris Voss.epub', 'Business', 'Negotiation'],
  ['Start with Why - Simon Sinek.epub', 'Business', 'Leadership'],

  // Philosophy
  ['Letters from a Stoic - Seneca.epub', 'Philosophy', 'Stoicism'],
  ['Enchiridion - Epictetus.epub', 'Philosophy', 'Stoicism'],
  ['Nicomachean Ethics - Aristotle.epub', 'Philosophy', 'Ethics'],
  ['Critique of Pure Reason - Immanuel Kant.pdf', 'Philosophy', 'Ethics'],
  ['Thus Spoke Zarathustra - Friedrich Nietzsche.epub', 'Philosophy', 'Existentialism'],
  ['Beyond Good and Evil - Friedrich Nietzsche.epub', 'Philosophy', 'Existentialism'],
  ['Being and Nothingness - Jean-Paul Sartre.pdf', 'Philosophy', 'Existentialism'],
  ['Being and Time - Martin Heidegger.pdf', 'Philosophy', 'Existentialism'],
  ['Tractatus Logico-Philosophicus - Ludwig Wittgenstein.pdf', 'Philosophy', 'Logic'],
  ['Sophies World - Epistemology and Philosophy.epub', 'Philosophy', 'Epistemology'],

  // Psychology
  ['Influence: The Psychology of Persuasion - Robert Cialdini.epub', 'Psychology', 'Behavioral'],
  ['Predictably Irrational - Dan Ariely.epub', 'Psychology', 'Behavioral'],
  ['The Interpretation of Dreams - Sigmund Freud.epub', 'Psychology', 'Psychoanalysis'],
  ['Mans Search for Meaning - Viktor Frankl.epub', 'Psychology', 'Clinical and therapy'],
  ['The Body Keeps the Score - Bessel van der Kolk.epub', 'Psychology', 'Clinical and therapy'],
  ['The Righteous Mind - Jonathan Haidt.epub', 'Psychology', 'Social'],
  ['The Man Who Mistook His Wife for a Hat - Oliver Sacks.epub', 'Psychology', 'Neuroscience'],

  // Self-help
  ['The Power of Habit - Charles Duhigg.epub', 'Self-help', 'Habits'],
  ['Deep Work - Cal Newport.epub', 'Self-help', 'Productivity'],
  ['The 7 Habits of Highly Effective People - Stephen Covey.epub', 'Self-help', 'Productivity'],
  ['Essentialism - Greg McKeown.epub', 'Self-help', 'Productivity'],
  ['The 48 Laws of Power - Robert Greene.epub', 'Self-help', 'Communication'],
  ['The Power of Now - Eckhart Tolle.epub', 'Self-help', 'Mindfulness'],
  ['The Obstacle Is the Way - Ryan Holiday.epub', 'Self-help', 'Mindfulness'],
  ['The Subtle Art of Not Giving a F*ck - Mark Manson.epub', 'Self-help', 'Career and life'],
  ['Cant Hurt Me - David Goggins.epub', 'Self-help', 'Career and life'],

  // Science
  ['The Elegant Universe - Brian Greene.epub', 'Science', 'Physics'],
  ['Seven Brief Lessons on Physics - Carlo Rovelli.epub', 'Science', 'Physics'],
  ['Cosmos - Carl Sagan.epub', 'Science', 'Astronomy'],
  ['Astrophysics for People in a Hurry - Neil deGrasse Tyson.epub', 'Science', 'Astronomy'],
  ['On the Origin of Species - Charles Darwin.epub', 'Science', 'Evolution'],
  ['The Selfish Gene - Richard Dawkins.epub', 'Science', 'Evolution'],
  ['The Double Helix - James Watson.epub', 'Science', 'Biology'],
  ['Organic Chemistry Fundamentals.pdf', 'Science', 'Chemistry'],

  // Medicine
  ['When Breath Becomes Air - Paul Kalanithi.epub', 'Medicine', 'Medical stories'],
  ['Complications - Atul Gawande.epub', 'Medicine', 'Medical stories'],
  ['Do No Harm - Henry Marsh.epub', 'Medicine', 'Medical stories'],
  ['Harrisons Principles of Internal Medicine.pdf', 'Medicine', 'Clinical'],
  ['Grays Anatomy for Students.pdf', 'Medicine', 'Anatomy and physiology'],
  ['Basic and Clinical Pharmacology.pdf', 'Medicine', 'Pharmacology'],

  // Health and fitness
  ['Outlive: The Science and Art of Longevity - Peter Attia.epub', 'Health and fitness', 'Longevity'],
  ['Strength Training Anatomy and Barbell Workouts.pdf', 'Health and fitness', 'Exercise and training'],
  ['Ketogenic Diet and Intermittent Fasting Nutrition.epub', 'Health and fitness', 'Nutrition'],
  ['Yoga Practice and Mobility Training.pdf', 'Health and fitness', 'Yoga and mobility'],

  // Technology
  ['Applied Cryptography and Cybersecurity - Bruce Schneier.pdf', 'Technology', 'Cybersecurity'],
  ['Semiconductor Manufacturing and Lithography.pdf', 'Technology', 'Hardware and chips'],
  ['5G Telecommunications and Wireless Networks.pdf', 'Technology', 'Telecom and networks'],
  ['Surveillance Capitalism and Big Tech.epub', 'Technology', 'Internet and media'],

  // Programming and AI
  ['Clean Code - Robert C. Martin.pdf', 'Programming and AI', 'Software engineering'],
  ['The Pragmatic Programmer.epub', 'Programming and AI', 'Software engineering'],
  ['Introduction to Algorithms - Thomas Cormen.pdf', 'Programming and AI', 'Algorithms'],
  ['The Art of Computer Programming - Donald Knuth.pdf', 'Programming and AI', 'Algorithms'],
  ['The C Programming Language - Brian Kernighan and Dennis Ritchie.pdf', 'Programming and AI', 'Languages'],
  ['Hands-On Machine Learning - Aurelien Geron.pdf', 'Programming and AI', 'AI and ML'],
  ['Deep Learning with Python - Francois Chollet.pdf', 'Programming and AI', 'AI and ML'],
  ['Operating System Concepts - Andrew Tanenbaum.pdf', 'Programming and AI', 'Systems and databases'],

  // Engineering
  ['Control Systems Engineering and PID Feedback.pdf', 'Engineering', 'Control and robotics'],
  ['Reinforced Concrete and Structural Analysis.pdf', 'Engineering', 'Civil'],
  ['Aerodynamics and Rocket Propulsion.pdf', 'Engineering', 'Aerospace'],
  ['Chemical Engineering Process Design.pdf', 'Engineering', 'Chemical'],

  // Maths
  ['Linear Algebra Done Right - Sheldon Axler.pdf', 'Maths', 'Algebra'],
  ['Calculus - Michael Spivak.pdf', 'Maths', 'Calculus and analysis'],
  ['Topology - James Munkres.pdf', 'Maths', 'Geometry and topology'],
  ['A Mathematicians Apology - G. H. Hardy.epub', 'Maths', 'Number theory'],
  ['How Not to Be Wrong - Jordan Ellenberg.epub', 'Maths', 'Probability and statistics'],
  ['Godel, Escher, Bach - Douglas Hofstadter.epub', 'Maths', 'Logic and foundations'],

  // History
  ['The Discovery of India - Jawaharlal Nehru.epub', 'History', 'Indian history'],
  ['The Anarchy - William Dalrymple.epub', 'History', 'Indian history'],
  ['Guns, Germs, and Steel - Jared Diamond.epub', 'History', 'World history'],
  ['The Silk Roads - Peter Frankopan.epub', 'History', 'World history'],
  ['The Rise and Fall of the Third Reich - William Shirer.epub', 'History', 'Military'],

  // Biography
  ['Shoe Dog: A Memoir - Phil Knight.epub', 'Biography', 'Founders and leaders'],
  ['Elon Musk - Ashlee Vance.epub', 'Biography', 'Founders and leaders'],
  ['Born a Crime - Trevor Noah.epub', 'Biography', 'Memoir'],
  ['The Diary of a Young Girl - Anne Frank.epub', 'Biography', 'Memoir'],
  ['My Experiments with Truth - Autobiography.epub', 'Biography', 'Political'],

  // Politics
  ['The Prince - Niccolo Machiavelli.epub', 'Politics', 'Political theory'],
  ['Leviathan - Thomas Hobbes.epub', 'Politics', 'Political theory'],
  ['A Theory of Justice - John Rawls.pdf', 'Politics', 'Political theory'],
  ['The Clash of Civilizations - Samuel Huntington.epub', 'Politics', 'Geopolitics'],
  ['The End of History and the Last Man - Francis Fukuyama.epub', 'Politics', 'Geopolitics'],

  // Law
  ['Introduction to the Constitution of India - D. D. Basu.pdf', 'Law', 'Constitutional law'],
  ['Criminal Law and Indian Penal Code.pdf', 'Law', 'Criminal law'],
  ['Corporate Law and Insolvency and Bankruptcy Code.pdf', 'Law', 'Corporate and tax law'],
  ['Taking Rights Seriously - Ronald Dworkin.pdf', 'Law', 'Jurisprudence'],

  // Religion
  ['Autobiography of a Yogi - Paramahansa Yogananda.epub', 'Religion', 'Spirituality'],
  ['Complete Works of Swami Vivekananda.epub', 'Religion', 'Hinduism'],
  ['The Dhammapada and Eightfold Path of Buddhism.epub', 'Religion', 'Buddhism'],
  ['Norse Mythology and Greek Myths.epub', 'Religion', 'Mythology'],
  ['Confessions of Saint Augustine.epub', 'Religion', 'Christianity'],

  // Fiction
  ['The Lord of the Rings - J. R. R. Tolkien.epub', 'Fiction', 'Fantasy'],
  ['Dune - Frank Herbert.epub', 'Fiction', 'Sci-fi'],
  ['Foundation - Isaac Asimov.epub', 'Fiction', 'Sci-fi'],
  ['Murder on the Orient Express - Agatha Christie.epub', 'Fiction', 'Mystery and thriller'],
  ['Pride and Prejudice - Jane Austen.epub', 'Fiction', 'Classics'],
  ['One Hundred Years of Solitude - Gabriel Garcia Marquez.epub', 'Fiction', 'Literary'],
  ['Norwegian Wood - Haruki Murakami.epub', 'Fiction', 'Literary'],
  ['Malgudi Days - R. K. Narayan.epub', 'Fiction', 'Short stories'],
  ['Train to Pakistan - Khushwant Singh.epub', 'Fiction', 'Historical'],

  // Poetry
  ['Collected Poems of Emily Dickinson.epub', 'Poetry', 'Classic poetry'],
  ['The Waste Land - T. S. Eliot.epub', 'Poetry', 'Classic poetry'],
  ['Selected Ghazals of Mirza Ghalib.epub', 'Poetry', 'Indian poetry'],

  // Comics
  ['Persepolis: The Story of a Childhood - Graphic Novel.epub', 'Comics', 'Graphic novels'],
  ['Naruto Vol 1 - Shonen Manga.pdf', 'Comics', 'Manga'],
  ['Pokémon Adventures Vol 1 - Pikachu.pdf', 'Comics', 'Manga'],
  ['Official Pokédex Deluxe Essential Handbook.pdf', 'Comics', 'Manga'],
  ['Demon Slayer Vol 1.epub', 'Comics', 'Manga'],
  ['Chacha Chaudhary and Sabu.pdf', 'Comics', 'Graphic novels'],
  ['Batman: Year One - DC Comics.pdf', 'Comics', 'Superheroes'],

  // Children
  ['Matilda - Roald Dahl.epub', 'Children', 'Middle grade'],
  ['Harry Potter and the Philosophers Stone - J. K. Rowling.epub', 'Children', 'Middle grade'],
  ['The Famous Five on a Treasure Island - Enid Blyton.epub', 'Children', 'Middle grade'],
  ['Grandma Bag of Stories - Sudha Murty.epub', 'Children', 'Middle grade'],
  ['Goodnight Moon - Picture Book.epub', 'Children', 'Picture books'],
  ['Kids Coloring Book Ages 4 to 8.pdf', 'Children', 'Picture books'],
  ['Panchatantra Fables and Folk Tales.epub', 'Children', 'Fairy tales'],

  // Games and hobbies
  ['Minecraft Official Beginners Handbook.pdf', 'Games and hobbies', 'Video games'],
  ['500 Challenging Sudoku Puzzles.pdf', 'Games and hobbies', 'Board games and puzzles'],
  ['Guinness World Records 2026.pdf', 'Games and hobbies', 'Hobbies and trivia'],

  // Regression: format/ambiguous words must never hijack serious books
  ['Encyclopedia of Chart Patterns - Technical Analysis.pdf', 'Finance', 'Options and trading'],
  ['The Encyclopedia of Trading Strategies.pdf', 'Finance', null],
  ['The Almanac of Finance.pdf', 'Finance', null],
  ['Encyclopedia of Philosophy.pdf', 'Philosophy', null],
  ['Encyclopedia of Medicine.pdf', 'Medicine', null],
  ['Encyclopedia of Mathematics.pdf', 'Maths', null],
  ['Hollywood Economics.pdf', 'Economics', null],
  ['Liars Poker - Wall Street Bond Trading.epub', 'Finance', null],

  // Art and design
  ['The Story of Art - E. H. Gombrich.pdf', 'Art and design', 'Art history'],
  ['The Visual Display of Quantitative Information - Edward Tufte.pdf', 'Art and design', 'Design and UX'],
  ['Understanding Exposure and Street Photography.pdf', 'Art and design', 'Photography'],
  ['Modern Architecture and Urban Design.pdf', 'Art and design', 'Architecture'],

  // Music
  ['Music Theory and Harmony for Composers.pdf', 'Music', 'Music theory'],
  ['Hindustani Classical Music: Raga and Tala.epub', 'Music', 'Classical'],
  ['Acoustic Guitar Chords and Sheet Music.pdf', 'Music', 'Instruments'],

  // Travel
  ['Lonely Planet Japan Travel Guide.epub', 'Travel', 'Guides'],
  ['Into Thin Air: Mountaineering Expedition.epub', 'Travel', 'Adventure'],
  ['City of Djinns: A Travelogue.epub', 'Travel', 'Travelogues'],

  // Cooking
  ['Mastering the Art of French Cooking - Julia Child.epub', 'Cooking', 'Recipes'],
  ['The Food Lab: Better Home Cooking Through Science - Kenji Lopez-Alt.epub', 'Cooking', 'Food science'],
  ['Sourdough Bread Making and Artisan Baking.epub', 'Cooking', 'Baking'],
  ['Madhur Jaffrey Indian Cooking.epub', 'Cooking', 'Regional cuisine'],

  // Nature
  ['Silent Spring - Rachel Carson.epub', 'Nature', 'Ecology and climate'],
  ['Braiding Sweetgrass - Robin Wall Kimmerer.epub', 'Nature', 'Botany and gardening'],
  ['Entangled Life: Fungi and Mushrooms - Merlin Sheldrake.epub', 'Nature', 'Botany and gardening'],
  ['Field Guide to Birds and Wildlife.pdf', 'Nature', 'Wildlife'],

  // Sports
  ['Playing It My Way: Test Cricket - Autobiography.epub', 'Sports', 'Cricket'],
  ['Born to Run: Ultramarathon Running.epub', 'Sports', 'Running and endurance'],
  ['Chess Endgame Strategy for Grandmasters.pdf', 'Sports', 'Chess'],
  ['Premier League Football Tactics.epub', 'Sports', 'Football'],

  // Parenting and relationships
  ['Cribsheet: Parenting Guide - Emily Oster.epub', 'Parenting and relationships', 'Parenting'],
  ['The Seven Principles for Making Marriage Work - John Gottman.epub', 'Parenting and relationships', 'Marriage and couples'],
  ['Mating in Captivity - Esther Perel.epub', 'Parenting and relationships', 'Marriage and couples'],

  // Education and exams
  ['UPSC Civil Services IAS Prelims Preparation Guide.pdf', 'Education and exams', 'UPSC and civil services'],
  ['Make It Stick: Study Skills and Active Recall.epub', 'Education and exams', 'Study skills'],
  ['IIT JEE Physics Practice Test Bank.pdf', 'Education and exams', 'Engineering and medical'],

  // Language and writing
  ['Bird by Bird: Some Instructions on Writing - Anne Lamott.epub', 'Language and writing', 'Writing craft'],
  ['The Sense of Style - Steven Pinker.epub', 'Language and writing', 'Grammar and style'],
  ['Introduction to Linguistics: Phonetics and Semantics.pdf', 'Language and writing', 'Linguistics']
];

// --- 60+ first-page samples across book | paper | article | document ---
const KIND_SAMPLES = [
  // Books (16)
  { name: 'Book: PDF with ISBN & copyright', input: { title: 'Capital Allocation.pdf', pages: 310, text: 'ISBN 978-0-06-231268-6\nCopyright © 2020 HarperCollins. All rights reserved.\nTable of Contents\nChapter 1: Return on Equity' }, kind: 'book', shelf: 'Finance' },
  { name: 'Book: EPUB novel with dialogue', input: { title: 'Harbor Mist.epub', pages: 240, epub: true, text: 'Chapter One\n"Did you hear the foghorn?" she asked.\n"Only twice," he replied, staring into the mist.\n"We should go back," she whispered.' }, kind: 'book', shelf: 'Fiction' },
  { name: 'Book: MIT Press textbook', input: { title: 'Algorithms_4e.pdf', pages: 620, text: 'MIT Press. Library of Congress Cataloging-in-Publication Data.\nPreface\nChapter 1: Asymptotic Complexity and Data Structures' }, kind: 'book', shelf: 'Programming and AI' },
  { name: 'Book: Penguin paperback', input: { title: 'Stoic_Letters.pdf', pages: 210, text: 'Published by Penguin Books. First published 1969.\nAll rights reserved.\nLetters from a Stoic by Seneca.' }, kind: 'book', shelf: 'Philosophy' },
  { name: 'Book: OReilly programming book', input: { title: 'Distributed_Systems.pdf', pages: 540, text: "O'Reilly Media. ISBN 978-1-449-37332-0\nTable of Contents\nChapter 1: Reliable, Scalable, and Maintainable Applications" }, kind: 'book', shelf: 'Programming and AI' },
  { name: 'Book: Unsure fallback 85 pages PDF', input: { title: 'Old_Scan.pdf', pages: 85, text: 'The morning train arrived at the quiet station just after dawn.' }, kind: 'book' },
  { name: 'Book: Unsure fallback EPUB 30 pages', input: { title: 'Short_Essay_Collection.epub', pages: 30, epub: true, text: 'A collection of quiet reflections written over a single winter.' }, kind: 'book' },
  { name: 'Book: History book with Prologue', input: { title: 'Deccan_Chronicles.pdf', pages: 380, text: 'ISBN 978-93-5305-111-2\nPrologue\nIn the seventeenth century, the Mughal Empire and Maratha confederacy reshaped the Deccan.' }, kind: 'book', shelf: 'History' },
  { name: 'Book: Cooking book with chapters', input: { title: 'Artisan_Bread.pdf', pages: 220, text: 'Copyright 2021. First edition.\nTable of Contents\nChapter 1: Sourdough Fermentation and Baking Basics' }, kind: 'book', shelf: 'Cooking' },
  { name: 'Book: Biography with publisher', input: { title: 'The_Life_of_a_Statesman.pdf', pages: 340, text: 'Oxford University Press. All rights reserved.\nChapter 1: Childhood and Early Life\nA biography of his upbringing, career, and legacy.' }, kind: 'book', shelf: 'Biography' },
  { name: 'Book: Medical textbook with ISBN', input: { title: 'Clinical_Cardiology.pdf', pages: 490, text: 'McGraw-Hill Education. ISBN 978-0-07-180000-1\nTable of Contents\nChapter 1: Hypertension and Myocardial Infarction' }, kind: 'book', shelf: 'Medicine' },
  { name: 'Book: Poetry volume', input: { title: 'Selected_Verses.epub', pages: 120, epub: true, text: 'Copyright 2018. Collected Poems and Sonnets.\nContents\nI. Winter Stanzas' }, kind: 'book', shelf: 'Poetry' },
  { name: 'Book: EPUB with subjects metadata', input: { title: 'Untold_Journey.epub', pages: 200, epub: true, subjects: ['Travel', 'Guidebooks'], text: 'A journey across the Andes.' }, kind: 'book', shelf: 'Travel' },
  { name: 'Book: Author metadata only', input: { title: 'Collected_Essays.pdf', author: 'Benjamin Graham', pages: 180, text: 'Copyright 1974. All rights reserved.' }, kind: 'book', shelf: 'Finance' },
  { name: 'Book: Children storybook', input: { title: 'Forest_Tales.epub', pages: 90, epub: true, text: 'Bedtime stories and fairy tales for children.\nChapter 1: The Talking Fox' }, kind: 'book', shelf: 'Children' },
  { name: 'Book: Psychology hardcover', input: { title: 'Mind_and_Bias.pdf', pages: 290, text: 'Random House. ISBN 978-0-374-27563-1\nChapter 1: Heuristics, Cognitive Bias, and System 1' }, kind: 'book', shelf: 'Psychology' },

  // Papers (18)
  { name: 'Paper: arXiv cs.CL LLM paper', input: { title: '2304.01234v2.pdf', pages: 15, text: 'arXiv:2304.01234v2 [cs.CL]\nSparse Attention for Long-Context Language Models\nAbstract\nWe propose a linear-time transformer attention mechanism.\n1. Introduction\nReferences' }, kind: 'paper', field: 'AI and computing', topic: 'Language models' },
  { name: 'Paper: arXiv cs.CV vision paper', input: { title: '2402.11223.pdf', pages: 12, twoCol: true, text: 'arXiv:2402.11223 [cs.CV]\nAbstract\nWe present a new object detection backbone for image classification [1, 2].\nReferences' }, kind: 'paper', field: 'AI and computing', topic: 'Vision' },
  { name: 'Paper: arXiv q-fin.PR options paper', input: { title: '2308.05511.pdf', pages: 24, text: 'arXiv:2308.05511 [q-fin.PR]\nAbstract\nWe derive closed-form implied volatility skew under rough stochastic volatility.\n1. Introduction\nReferences' }, kind: 'paper', field: 'Finance', topic: 'Options and volatility' },
  { name: 'Paper: SSRN finance working paper', input: { title: 'SSRN-id4512890_options_volatility.pdf', pages: 32, text: 'Abstract: This paper investigates option-implied volatility skew and equity return predictability. Prior studies (Fama and French, 2015; Bali et al., 2019) document anomalies.\n1. Introduction\n2. Methodology\nReferences' }, kind: 'paper', field: 'Finance' },
  { name: 'Paper: NBER economics working paper', input: { title: 'Monetary_Transmission.pdf', pages: 41, text: 'NBER Working Paper No. 31482\nDepartment of Economics, University of Chicago\nEmail: author@uchicago.edu\nAbstract\nWe examine monetary policy shocks and inflation.\nJEL Classification: E52, F41.\n1. Introduction\nReferences' }, kind: 'paper', field: 'Economics', topic: 'Monetary policy' },
  { name: 'Paper: DOI econometrics paper', input: { title: '10.1093_qje_qjaa012.pdf', pages: 38, text: 'Abstract\nThis paper analyzes intergenerational mobility using difference in differences and causal inference.\nReferences' }, kind: 'paper', field: 'Economics' },
  { name: 'Paper: EPUB academic paper (not book!)', input: { title: 'Quantum_Entanglement.epub', pages: 16, epub: true, text: 'DOI: 10.1103/PhysRevLett.130.010201\narXiv:2301.00123 [quant-ph]\nAbstract\nWe study decoherence in multi-qubit entangled states.\n1. Introduction\nReferences' }, kind: 'paper', field: 'Physics', topic: 'Quantum' },
  { name: 'Paper: TXT preprint math.PR', input: { title: 'random_walks.txt', pages: 19, text: 'arXiv:2405.00999 [math.PR]\nAbstract\nWe prove a martingale central limit theorem for random walks on graphs.\n1. Introduction\nReferences' }, kind: 'paper', field: 'Maths', topic: 'Probability and stats' },
  { name: 'Paper: NeurIPS RL paper two-column', input: { title: 'Policy_Gradients.pdf', pages: 11, twoCol: true, text: 'Proceedings of NeurIPS 2024\nAbstract\nWe analyze variance reduction in reinforcement learning policy gradient methods [1, 3].\n1. Introduction\nReferences' }, kind: 'paper', field: 'AI and computing', topic: 'Reinforcement learning' },
  { name: 'Paper: Medical clinical trial (NEJM)', input: { title: 'Oncology_Trial.pdf', pages: 10, text: 'NEJM Vol. 390, No. 4, pp. 312-322. ISSN 0028-4793\nAbstract\nIn this double blind randomized controlled trial of immunotherapy for carcinoma (Lee et al., 2023), survival improved.\nReferences' }, kind: 'paper', field: 'Medicine' },
  { name: 'Paper: Biology CRISPR genomics', input: { title: 'CRISPR_Screening.pdf', pages: 14, text: 'arXiv:2310.03321 [q-bio.GN]\nAbstract\nWe perform genome-wide CRISPR gene expression profiling using RNA-seq.\nReferences' }, kind: 'paper', field: 'Biology', topic: 'Genomics and CRISPR' },
  { name: 'Paper: PhD Dissertation (150 pages)', input: { title: 'Thesis_Final.pdf', pages: 150, text: 'A Dissertation Submitted to the Faculty of the Institute of Technology in Partial Fulfillment of the Requirements for the Degree of Doctor of Philosophy.\nAbstract\nWe study distributed consensus and zero knowledge cryptography.\nBibliography' }, kind: 'paper', field: 'AI and computing', topic: 'Systems and security' },
  { name: 'Paper: Engineering robotics IEEE', input: { title: 'Drone_MPC.pdf', pages: 8, twoCol: true, text: 'IEEE Transactions on Robotics\nAbstract\nWe propose a model predictive control trajectory planner for autonomous quadrotor drones [1].\nIndex Terms: robotics, control\nReferences' }, kind: 'paper', field: 'Engineering', topic: 'Robotics and control' },
  { name: 'Paper: Psychology cognitive study', input: { title: 'Working_Memory_2025.pdf', pages: 18, text: 'Journal of Experimental Psychology, Vol. 154, No. 2, pp. 45-62.\nAbstract\nIn this paper, we examine working memory capacity and cognitive bias in decision making (Kahneman et al., 2011).\nReferences' }, kind: 'paper', field: 'Psychology', topic: 'Cognitive' },
  { name: 'Paper: Law review article', input: { title: 'Antitrust_Platforms.pdf', pages: 44, text: 'Corresponding author: prof@law.harvard.edu\nAbstract\nThis paper analyzes antitrust and securities regulation in digital platforms.\n1. Introduction\nBibliography' }, kind: 'paper', field: 'Law', topic: 'Corporate and regulatory' },
  { name: 'Paper: Climate science', input: { title: 'Aerosol_Forcing.pdf', pages: 14, text: 'DOI: 10.1038/s41558-024-01900-1\nAbstract\nWe quantify radiative forcing from greenhouse gas emissions and aerosols under IPCC climate change scenarios.\nReferences' }, kind: 'paper', field: 'Earth and climate', topic: 'Climate' },
  { name: 'Paper: Market microstructure', input: { title: 'Order_Book_Dynamics.pdf', pages: 26, text: 'arXiv:2403.07712 [q-fin.TR]\nAbstract\nWe study limit order book liquidity, bid-ask spread, and high frequency trading price discovery.\nReferences' }, kind: 'paper', field: 'Finance', topic: 'Market microstructure' },
  { name: 'Paper: Chemistry perovskite', input: { title: 'Perovskite_Cells.pdf', pages: 9, text: 'DOI: 10.1021/jacs.2024.0012\nAbstract\nWe synthesize stable perovskite nanoparticles and analyze catalysis via spectroscopy.\nReferences' }, kind: 'paper', field: 'Chemistry' },

  // Articles (8)
  { name: 'Article: Finance blog', input: { title: 'Why Cash Flow Beats Earnings', article: true, text: 'Free cash flow, working capital, and balance sheet discipline matter more than accounting profit.' }, kind: 'article', shelf: 'Finance' },
  { name: 'Article: Tech essay', input: { title: 'How Postgres Indexes Work', article: true, text: 'PostgreSQL B-tree indexes, query plans, and relational database latency.' }, kind: 'article', shelf: 'Programming and AI' },
  { name: 'Article: Medicine explainer', input: { title: 'Understanding Hypertension', article: true, text: 'Clinicians monitor systolic hypertension alongside diabetes mellitus and cholesterol panels.' }, kind: 'article', shelf: 'Medicine' },
  { name: 'Article: Philosophy essay', input: { title: 'Stoicism for Modern Life', article: true, text: 'Seneca and Marcus Aurelius taught eudaimonia, virtue ethics, and calm.' }, kind: 'article', shelf: 'Philosophy' },
  { name: 'Article: History longread', input: { title: 'The Fall of the Mughal Empire', article: true, text: 'In the eighteenth century the Mughal Empire weakened as the Marathas and East India Company rose.' }, kind: 'article', shelf: 'History' },
  { name: 'Article: Cooking post', input: { title: 'Perfect Sourdough Crumb', article: true, text: 'Fermentation, baking temperature, oven spring, and sourdough bread making.' }, kind: 'article', shelf: 'Cooking' },
  { name: 'Article: Travel diary', input: { title: 'Backpacking Across Ladakh', article: true, text: 'A solo travel itinerary and trekking guide through mountain passes.' }, kind: 'article', shelf: 'Travel' },
  { name: 'Article: Sports analysis', input: { title: 'Test Cricket Swing Bowling', article: true, text: 'How a Test cricket bowler moves the ball through the air across an innings.' }, kind: 'article', shelf: 'Sports' },

  // Documents (20)
  { name: 'Doc: Electricity bill', input: { title: 'Electricity_Bill_June.pdf', pages: 2, text: 'Electricity Bill\nConsumer No: 99120\nDue Date: 18 June\nAmount Payable: Rs 2,840' }, kind: 'document', shelf: 'Bills and receipts' },
  { name: 'Doc: GST Tax Invoice', input: { title: 'Invoice_2026_09.pdf', pages: 1, text: 'Tax Invoice\nGSTIN: 29ABCDE1234F1Z5\nSubtotal: 10,000\nCGST 9%, SGST 9%\nTotal Payable: 11,800' }, kind: 'document', shelf: 'Bills and receipts' },
  { name: 'Doc: Payment receipt', input: { title: 'Receipt_4421.pdf', pages: 1, text: 'Payment Receipt\nReceipt No: 4421\nReceived with thanks Rs 5,000 paid via UPI.' }, kind: 'document', shelf: 'Bills and receipts' },
  { name: 'Doc: Bank statement', input: { title: 'Statement_Apr2026.pdf', pages: 5, text: 'Consolidated Account Statement\nOpening Balance: 1,20,000\nIFSC HDFC0000240\nNEFT and RTGS transfers\nClosing Balance: 1,42,000' }, kind: 'document', shelf: 'Bank and tax' },
  { name: 'Doc: Zerodha contract note', input: { title: 'Contract_Note_12Dec.pdf', pages: 3, text: 'Contract Note cum Tax Invoice\nNSE Equity Derivatives\nDemat Holdings Summary' }, kind: 'document', shelf: 'Bank and tax' },
  { name: 'Doc: Form 16 TDS', input: { title: 'Form16_2025.pdf', pages: 4, text: 'Form 16\nCertificate for Tax Deducted at Source\nAssessment Year 2025-26\nPAN Number: ABCDE1234F' }, kind: 'document', shelf: 'Bank and tax' },
  { name: 'Doc: Payslip', input: { title: 'Payslip_Nov2026.pdf', pages: 1, text: 'Salary Slip for November 2026\nGross Salary: 1,50,000\nNet Pay: 1,24,000' }, kind: 'document', shelf: 'Bank and tax' },
  { name: 'Doc: IRCTC Train ticket', input: { title: 'E_Ticket_PNR_4829103847.pdf', pages: 1, text: 'IRCTC Electronic Reservation Slip\nTrain No: 12952 Mumbai Rajdhani\nCoach: A2, Berth: 14\nPassenger: A. Sharma' }, kind: 'document', shelf: 'Certificates and tickets' },
  { name: 'Doc: Flight boarding pass', input: { title: 'Boarding_Pass_6E204.pdf', pages: 1, text: 'Boarding Pass\nFlight No: 6E 204\nGate No: 12\nSeat No: 14A\nDeparture: BLR Arrival: DEL' }, kind: 'document', shelf: 'Certificates and tickets' },
  { name: 'Doc: Degree certificate', input: { title: 'BTech_Certificate.pdf', pages: 1, text: 'Certificate of Completion\nThis is to certify that Priya Nair has completed the requirements for the Degree Certificate.' }, kind: 'document', shelf: 'Certificates and tickets' },
  { name: 'Doc: Rental lease agreement', input: { title: 'Rental_Agreement.pdf', pages: 7, text: 'Rental Agreement\nTHIS AGREEMENT is made between Lessor and Lessee.\nWitnesseth: In witness whereof the parties sign.' }, kind: 'document', shelf: 'Contracts and forms' },
  { name: 'Doc: NDA contract', input: { title: 'Mutual_NDA.pdf', pages: 5, text: 'Non-Disclosure Agreement\nHereinafter referred to as Receiving Party.\nIn witness whereof authorized signatory.' }, kind: 'document', shelf: 'Contracts and forms' },
  { name: 'Doc: Appliance user manual', input: { title: 'Espresso_Machine_Manual.pdf', pages: 36, text: 'User Manual\nSafety Precautions\nGetting Started\nTroubleshooting\nSpecifications and Warranty' }, kind: 'document', shelf: 'Manuals' },
  { name: 'Doc: Hardware datasheet', input: { title: 'STM32_Datasheet.pdf', pages: 64, text: 'Technical Manual and Datasheet\nModel No: STM32F407\nElectrical Specifications\nOperating Instructions' }, kind: 'document', shelf: 'Manuals' },
  { name: 'Doc: HDFC Annual Report (120pp)', input: { title: 'HDFC_Annual_Report_2025_26.pdf', pages: 120, text: 'Annual Report 2025-26\nBoard of Directors Report to Shareholders\nStandalone Balance Sheet and Consolidated Financial Statements' }, kind: 'document', shelf: 'Reports' },
  { name: 'Doc: Quarterly earnings release', input: { title: 'TCS_Q2_FY26_Results.pdf', pages: 18, text: 'Quarterly Results for Q2 FY26\nEarnings Release\nIndependent Auditor Review Report' }, kind: 'document', shelf: 'Reports' },
  { name: 'Doc: Pitch deck slides', input: { title: 'SeriesA_Deck.pdf', pages: 16, slides: true, text: 'Pitch Deck\nAgenda\nKey Takeaways\nNext Steps\nQ&A' }, kind: 'document', shelf: 'Slides' },
  { name: 'Doc: Lecture notes handout', input: { title: 'Week5_Notes.pdf', pages: 12, text: 'Lecture Notes\nLecture 5: Dynamic Programming\nCourse Handout, Spring 2026\nInstructor: Prof. Rao' }, kind: 'document', shelf: 'Study notes' },
  { name: 'Doc: Exam question paper', input: { title: 'GATE_CS_2025.pdf', pages: 14, text: 'Question Paper\nGATE 2025\nTime Allowed: 3 Hours\nMaximum Marks: 100\nInstructions to Candidates\nQ1.' }, kind: 'document', shelf: 'Question papers' },
  { name: 'Doc: Resume / CV', input: { title: 'Resume_2026.pdf', pages: 2, text: 'Resume\nWork Experience\nSenior Engineer at Acme\nEducation\nTechnical Skills\ngithub.com/user' }, kind: 'document', shelf: 'Resumes and CVs' }
];

const AMBIGUOUS = ['bank', 'stock', 'interest', 'will', 'reason', 'cell', 'power', 'program', 'market', 'state', 'spirit', 'character', 'model', 'return', 'bond', 'capital'];
for (const w of AMBIGUOUS) {
  cases.push({ name: `Null: ambiguous single word "${w}" alone`, input: { title: w, folder: '', text: `${w} ${w} ${w}` }, want: null });
}

let failed = 0;

// 1. Check exports
for (const s of REQUIRED_SHELVES) {
  if (!SHELVES.includes(s)) { console.log('FAIL: missing shelf in SHELVES:', s); failed++; }
}
for (const s of BOOK_SHELVES) {
  if (!Array.isArray(TOPICS[s]) || TOPICS[s].length < 2) { console.log('FAIL: missing TOPICS for shelf:', s); failed++; }
}
if (PAPER_FIELDS.length < 10 || DOC_TYPES.length < 8 || RULE_VERSION < 4) {
  console.log('FAIL: missing PAPER_FIELDS / DOC_TYPES / RULE_VERSION'); failed++;
}

// 2. Check kinds.js shared helper
if (!isBook({ title: 'X' }) || isBook({ title: 'X', web: 'https://a.com' }) || isBook({ title: 'X', shelf: 'Research papers' }) || isBook({ title: 'X', kind: 'paper' }) || isBook({ title: 'X', kind: 'document' })) {
  console.log('FAIL: isBook helper mismatch'); failed++;
}
if (kindOf({ shelf: 'Research papers' }) !== 'paper' || categoryOf({ kind: 'paper', shelf: 'Research papers', field: 'Finance' }) !== 'Finance') {
  console.log('FAIL: kindOf/categoryOf legacy paper mismatch'); failed++;
}

// 3. Run core shelf cases
for (const c of cases) {
  const res = classify(c.input);
  const got = shelfFor(c.input);
  if (got !== c.want) {
    console.log(`FAIL [${c.name}]: expected shelf ${JSON.stringify(c.want)}, got ${JSON.stringify(got)} (kind=${res.kind})`);
    failed++;
  }
  if (c.topic && res.topic !== c.topic) {
    console.log(`FAIL [${c.name}]: expected topic ${JSON.stringify(c.topic)}, got ${JSON.stringify(res.topic)}`);
    failed++;
  }
}

// 4. Run 125+ real titles
let realOk = 0;
for (const [title, wantShelf, wantTopic] of REAL_TITLES) {
  const res = classify({ title, epub: title.endsWith('.epub') });
  if (res.shelf !== wantShelf) {
    console.log(`FAIL [Real title: ${title}]: expected shelf ${wantShelf}, got ${res.shelf} (kind=${res.kind})`);
    failed++;
  } else if (wantTopic && res.topic !== wantTopic) {
    console.log(`FAIL [Real title topic: ${title}]: expected topic ${wantTopic}, got ${res.topic}`);
    failed++;
  } else {
    realOk++;
  }
}

// 4b. Author given only in the metadata, or only in the first page
for (const [input, want] of [
  [{ title: 'Maps of Meaning', author: 'Jordan Peterson' }, 'Philosophy'],
  [{ title: 'scan0012.pdf', author: 'Jordan B. Peterson', pages: 500 }, 'Philosophy'],
  [{ title: 'Collected Talks', author: 'Krishnamurti' }, 'Philosophy'],
  [{ title: 'Principles', author: 'Gregory Mankiw' }, 'Economics']
]) {
  const got = shelfFor(input);
  if (got !== want) { console.log(`FAIL [Author field: ${JSON.stringify(input)}]: expected ${want}, got ${got}`); failed++; }
}

// 5. Run 60+ first-page kind samples
let kindOk = 0;
for (const s of KIND_SAMPLES) {
  const res = classify(s.input);
  let ok = res.kind === s.kind;
  if (s.shelf && res.shelf !== s.shelf) ok = false;
  if (s.field && res.field !== s.field) ok = false;
  if (s.topic && res.topic !== s.topic) ok = false;
  if (!ok) {
    console.log(`FAIL [Kind: ${s.name}]: want ${JSON.stringify({ kind: s.kind, shelf: s.shelf, field: s.field, topic: s.topic })}, got ${JSON.stringify(res)}`);
    failed++;
  } else {
    kindOk++;
  }
}

// 6. Check mapSubjects never leaks raw untrusted text & maps cleanly
const mapped = mapSubjects(['<script>alert(1)</script>', 'Options (Finance)', 'Derivatives', 'Random Unmapped Subject']);
if (mapped.shelf !== 'Finance' || mapped.topic !== 'Options and trading') {
  console.log('FAIL [mapSubjects]:', mapped); failed++;
}
const mappedJunk = mapSubjects(['<img onerror=alert(1)>', 'Completely Unknown Junk']);
if (mappedJunk.shelf !== null || mappedJunk.topic !== null) {
  console.log('FAIL [mapSubjects junk]:', mappedJunk); failed++;
}

// 7. Check online lookup logic (agreement, dropped connection != miss, miss remembered, never for papers/articles/bills)
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

if (canLookupOnline({ title: 'Paper', kind: 'paper' }) || canLookupOnline({ title: 'Art', web: 'https://x.com' }) || canLookupOnline({ title: 'Electricity bill march' }) || canLookupOnline({ title: 'Invoice 123', kind: 'document' })) {
  console.log('FAIL [canLookupOnline]: allowed non-book'); failed++;
}

// Dropped connection must NOT record a miss
const dropRes = await lookupOnline({ title: 'Mysterious Book - Jane Smith' }, { id: 'b-drop', lookupOn: () => true, fetchFn: async () => { throw new Error('network down'); } });
if (dropRes.status !== 'offline' || isMissed('b-drop')) {
  console.log('FAIL [dropped connection]:', dropRes, isMissed('b-drop')); failed++;
}

// Wrong author must NOT be accepted (recorded as miss)
const badAuthRes = await lookupOnline({ title: 'The Alchemist - Wrong Author' }, {
  id: 'b-badauth', lookupOn: () => true,
  fetchFn: async () => ({ ok: true, status: 200, headers: { get: () => '' }, json: async () => ({ docs: [{ title: 'The Alchemist', author_name: ['Paulo Coelho'], subject: ['Fiction'] }] }) })
});
if (badAuthRes.status !== 'miss' || !isMissed('b-badauth')) {
  console.log('FAIL [author disagreement]:', badAuthRes, isMissed('b-badauth')); failed++;
}

// Agreeing title + author maps subjects cleanly
const goodOnline = await lookupOnline({ title: 'Chip War - Chris Miller' }, {
  id: 'b-good', lookupOn: () => true,
  fetchFn: async () => ({ ok: true, status: 200, headers: { get: () => '' }, json: async () => ({ docs: [{ title: 'Chip War', author_name: ['Chris Miller'], subject: ['Semiconductors', 'Microprocessors', '<b>XSS</b>'] }] }) })
});
if (goodOnline.status !== 'ok' || goodOnline.shelf !== 'Technology' || goodOnline.topic !== 'Hardware and chips') {
  console.log('FAIL [online agree]:', goodOnline); failed++;
}

// 8. Speed check: 12,000-character realistic text in under 2 ms once warm
const basePara = 'Before allocating capital into equities or fixed income instruments, an analyst studies the balance sheet, cash flow statement, EBITDA margins, and long-term return on equity. Regulatory filings with SEBI and quarterly earnings calls reveal working capital discipline, debt covenants, and dividend payout sustainability across business cycles. ';
const bigText = basePara.repeat(Math.ceil(12000 / basePara.length)).slice(0, 12000);
for (let i = 0; i < 8; i++) classify({ title: 'Corporate_Finance_Book.pdf', folder: 'Downloads', pages: 300, text: bigText });
const runs = 30;
let lastRes = null, avgMs = Infinity; // the best of eight rounds: a machine that is busy for a moment says nothing about the sorter
for (let k = 0; k < 8; k++) {
  const t0 = performance.now();
  for (let i = 0; i < runs; i++) lastRes = classify({ title: 'Corporate_Finance_Book.pdf', folder: 'Downloads', pages: 300, text: bigText });
  avgMs = Math.min(avgMs, (performance.now() - t0) / runs);
}
const LIMIT = process.env.CI ? 8 : 2; // GitHub's machines are up to five times slower
if (lastRes.shelf !== 'Finance') {
  console.log(`FAIL [Speed test classification]: expected "Finance", got ${JSON.stringify(lastRes)}`);
  failed++;
}
if (avgMs >= LIMIT) {
  console.log(`FAIL [Speed test]: 12,000 chars took ${avgMs.toFixed(2)} ms (limit ${LIMIT} ms)`);
  failed++;
}

console.log(`Ran ${cases.length} core + ${REAL_TITLES.length} real titles (${realOk} ok) + ${KIND_SAMPLES.length} kind samples (${kindOk} ok) + online/kinds + speed (${avgMs.toFixed(2)} ms / 12k chars). Failures: ${failed}`);
if (failed > 0) {
  console.log('RESULT FAIL');
  process.exit(1);
}
console.log('RESULT PASS');
