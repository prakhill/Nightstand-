import { score as matchScore } from './match.js';

// Offline kind (book | paper | article | document), shelf/field/type & topic classifier
// with optional idle Open Library subject fallback (lazy-loaded, never at launch).

export const RULE_VERSION = 4;

export const SHELVES = [
  'Finance', 'Economics', 'Business', 'Philosophy', 'Psychology', 'Self-help',
  'Science', 'Medicine', 'Health and fitness', 'Technology', 'Programming and AI',
  'Engineering', 'Maths', 'History', 'Biography', 'Politics', 'Law', 'Religion',
  'Fiction', 'Poetry', 'Comics', 'Children', 'Games and hobbies', 'Art and design', 'Music', 'Travel',
  'Cooking', 'Nature', 'Sports', 'Parenting and relationships', 'Education and exams',
  'Language and writing', 'Research papers'
];

export const BOOK_SHELVES = SHELVES.filter((s) => s !== 'Research papers');

export const TOPICS = {
  'Finance': ['Investing', 'Options and trading', 'Valuation', 'Accounting', 'Personal finance', 'Banking', 'Corporate finance', 'Crypto'],
  'Economics': ['Macroeconomics', 'Microeconomics', 'Development', 'Behavioral economics', 'Economic history', 'Trade and policy'],
  'Business': ['Startups', 'Management', 'Strategy', 'Marketing', 'Operations', 'Leadership', 'Negotiation'],
  'Philosophy': ['Stoicism', 'Ethics', 'Existentialism', 'Eastern', 'Epistemology', 'Metaphysics', 'Logic', 'Political philosophy'],
  'Psychology': ['Cognitive', 'Behavioral', 'Clinical and therapy', 'Psychoanalysis', 'Social', 'Neuroscience'],
  'Self-help': ['Habits', 'Productivity', 'Communication', 'Mindfulness', 'Career and life'],
  'Science': ['Physics', 'Biology', 'Chemistry', 'Astronomy', 'Earth science', 'Evolution'],
  'Medicine': ['Clinical', 'Anatomy and physiology', 'Pharmacology', 'Oncology', 'Cardiology', 'Public health', 'Medical stories'],
  'Health and fitness': ['Nutrition', 'Exercise and training', 'Sleep', 'Longevity', 'Yoga and mobility', 'Mental wellbeing'],
  'Technology': ['Hardware and chips', 'Internet and media', 'Cybersecurity', 'Tech history', 'Telecom and networks'],
  'Programming and AI': ['AI and ML', 'Systems and databases', 'Languages', 'Software engineering', 'Algorithms', 'Web and mobile'],
  'Engineering': ['Electrical', 'Mechanical', 'Civil', 'Aerospace', 'Chemical', 'Control and robotics'],
  'Maths': ['Calculus and analysis', 'Algebra', 'Probability and statistics', 'Geometry and topology', 'Number theory', 'Logic and foundations'],
  'History': ['Indian history', 'Ancient', 'Medieval', 'Modern', 'World history', 'Military'],
  'Biography': ['Memoir', 'Founders and leaders', 'Scientists and thinkers', 'Artists and writers', 'Political'],
  'Politics': ['Indian polity', 'Geopolitics', 'Political theory', 'Public policy', 'Elections and democracy'],
  'Law': ['Constitutional law', 'Criminal law', 'Corporate and tax law', 'Jurisprudence', 'International law'],
  'Religion': ['Spirituality', 'Mythology', 'Hinduism', 'Buddhism', 'Christianity', 'Islam', 'Comparative'],
  'Fiction': ['Classics', 'Sci-fi', 'Fantasy', 'Mystery and thriller', 'Historical', 'Literary', 'Romance', 'Short stories'],
  'Poetry': ['Classic poetry', 'Modern poetry', 'Indian poetry', 'Anthologies'],
  'Comics': ['Manga', 'Graphic novels', 'Superheroes'],
  'Children': ['Picture books', 'Middle grade', 'Young adult', 'Fairy tales'],
  'Games and hobbies': ['Video games', 'Board games and puzzles', 'Hobbies and trivia'],
  'Art and design': ['Design and UX', 'Architecture', 'Art history', 'Photography', 'Drawing and painting'],
  'Music': ['Music theory', 'History and biography', 'Instruments', 'Classical'],
  'Travel': ['Travelogues', 'Guides', 'Adventure'],
  'Cooking': ['Recipes', 'Baking', 'Food science', 'Regional cuisine'],
  'Nature': ['Wildlife', 'Ecology and climate', 'Botany and gardening', 'Oceans and mountains'],
  'Sports': ['Cricket', 'Football', 'Running and endurance', 'Chess', 'Sports biography'],
  'Parenting and relationships': ['Parenting', 'Marriage and couples', 'Family'],
  'Education and exams': ['UPSC and civil services', 'Finance exams', 'Engineering and medical', 'Study skills', 'Pedagogy'],
  'Language and writing': ['Writing craft', 'Grammar and style', 'Linguistics', 'Language learning']
};

export const PAPER_FIELDS = [
  'AI and computing', 'Finance', 'Economics', 'Medicine', 'Physics', 'Maths',
  'Biology', 'Psychology', 'Engineering', 'Social science', 'Law', 'Chemistry',
  'Earth and climate'
];

export const PAPER_TOPICS = {
  'AI and computing': ['Language models', 'Vision', 'Reinforcement learning', 'Systems and security', 'Machine learning', 'Algorithms'],
  'Finance': ['Options and volatility', 'Asset pricing', 'Market microstructure', 'Risk', 'Corporate finance', 'Portfolio and quant'],
  'Economics': ['Macroeconomics', 'Monetary policy', 'Development', 'Labor and public', 'Trade', 'Econometrics'],
  'Medicine': ['Clinical trials', 'Oncology', 'Cardiology', 'Epidemiology', 'Neurology', 'Pharmacology'],
  'Physics': ['Quantum', 'Astrophysics', 'Condensed matter', 'Particle physics', 'Optics and fluids'],
  'Maths': ['Analysis', 'Algebra', 'Probability and stats', 'Geometry and topology', 'Number theory'],
  'Biology': ['Genomics and CRISPR', 'Neuroscience', 'Cell and molecular', 'Ecology and evolution'],
  'Psychology': ['Cognitive', 'Clinical', 'Social', 'Behavioral'],
  'Engineering': ['Electrical and signal', 'Mechanical and fluid', 'Robotics and control', 'Materials'],
  'Social science': ['Political science', 'Sociology', 'Education', 'Demographics'],
  'Law': ['Constitutional', 'Corporate and regulatory', 'International', 'Criminal'],
  'Chemistry': ['Organic', 'Physical', 'Biochemistry', 'Materials'],
  'Earth and climate': ['Climate', 'Geology', 'Oceanography']
};

export const DOC_TYPES = [
  'Bills and receipts', 'Bank and tax', 'Manuals', 'Reports', 'Slides',
  'Study notes', 'Question papers', 'Contracts and forms', 'Certificates and tickets',
  'Resumes and CVs'
];

const IDX = Object.fromEntries(SHELVES.map((s, i) => [s, i]));
const RP = IDX['Research papers'], FIC = IDX.Fiction, HIS = IDX.History, BIO = IDX.Biography;

const TOPIC_IDX = SHELVES.map((s) => {
  const m = new Map();
  (TOPICS[s] || []).forEach((t, i) => m.set(t, i + 1));
  return m;
});

const PF_IDX = Object.fromEntries(PAPER_FIELDS.map((f, i) => [f, i]));
const PT_IDX = PAPER_FIELDS.map((f) => {
  const m = new Map();
  (PAPER_TOPICS[f] || []).forEach((t, i) => m.set(t, i + 1));
  return m;
});

const GENERIC_FOLDER = new Set([
  'download', 'downloads', 'document', 'documents', 'doc', 'docs', 'book', 'books',
  'ebook', 'ebooks', 'pdf', 'pdfs', 'file', 'files', 'my files', 'new folder',
  'untitled', 'untitled folder', 'desktop', 'drive', 'my drive', 'google drive',
  'icloud', 'icloud drive', 'inbox', 'reading', 'to read', 'read later', 'library',
  'nightstand', 'article', 'articles', 'saved', 'misc', 'miscellaneous', 'other',
  'others', 'temp', 'tmp', 'archive', 'stuff', 'general', 'personal', 'work',
  'study', 'notes', 'import', 'imports', 'shared', 'home', 'folder', 'backup'
]);

// Folder keywords -> [shelfIdx, topicIdx]
const FOLDER_MAP = new Map();
const addF = (shelf, topic, words) => {
  const si = IDX[shelf], ti = topic ? (TOPIC_IDX[si].get(topic) || 0) : 0;
  for (const w of words) FOLDER_MAP.set(w, [si, ti]);
};
addF('Finance', '', ['finance', 'financial', 'markets', 'stocks', 'derivatives']);
addF('Finance', 'Investing', ['investing', 'investment', 'investments', 'value investing']);
addF('Finance', 'Options and trading', ['trading', 'options', 'futures', 'technical analysis']);
addF('Finance', 'Valuation', ['valuation']);
addF('Finance', 'Accounting', ['accounting', 'tax', 'taxation', 'audit']);
addF('Finance', 'Personal finance', ['personal finance', 'wealth']);
addF('Finance', 'Banking', ['banking']);
addF('Finance', 'Crypto', ['crypto', 'cryptocurrency', 'bitcoin']);
addF('Economics', '', ['economics', 'econ', 'economy', 'econometrics']);
addF('Economics', 'Macroeconomics', ['macroeconomics', 'macro']);
addF('Economics', 'Microeconomics', ['microeconomics', 'micro']);
addF('Business', '', ['business', 'mba', 'consulting']);
addF('Business', 'Startups', ['startups', 'startup', 'entrepreneurship']);
addF('Business', 'Management', ['management']);
addF('Business', 'Marketing', ['marketing', 'branding']);
addF('Business', 'Strategy', ['strategy']);
addF('Business', 'Leadership', ['leadership']);
addF('Philosophy', '', ['philosophy', 'philosophical', 'metaphysics']);
addF('Philosophy', 'Stoicism', ['stoicism', 'stoic']);
addF('Philosophy', 'Ethics', ['ethics']);
addF('Philosophy', 'Existentialism', ['existentialism']);
addF('Psychology', '', ['psychology', 'psych']);
addF('Psychology', 'Behavioral', ['behavioral', 'behavioural']);
addF('Psychology', 'Psychoanalysis', ['psychoanalysis']);
addF('Psychology', 'Clinical and therapy', ['therapy', 'mental health']);
addF('Psychology', 'Neuroscience', ['neuroscience']);
addF('Self-help', '', ['self help', 'selfhelp', 'self improvement', 'personal development', 'personal growth']);
addF('Self-help', 'Productivity', ['productivity']);
addF('Self-help', 'Habits', ['habits']);
addF('Self-help', 'Mindfulness', ['mindfulness']);
addF('Science', '', ['science', 'sciences', 'popular science']);
addF('Science', 'Physics', ['physics']);
addF('Science', 'Chemistry', ['chemistry']);
addF('Science', 'Biology', ['biology']);
addF('Science', 'Astronomy', ['astronomy', 'astrophysics', 'cosmology']);
addF('Science', 'Earth science', ['geology']);
addF('Science', 'Evolution', ['evolution']);
addF('Medicine', '', ['medicine', 'medical', 'healthcare', 'clinical', 'surgery', 'mbbs', 'doctors']);
addF('Medicine', 'Anatomy and physiology', ['anatomy', 'physiology']);
addF('Medicine', 'Pharmacology', ['pharmacology', 'pathology']);
addF('Health and fitness', '', ['health', 'fitness', 'wellness', 'health and fitness']);
addF('Health and fitness', 'Nutrition', ['nutrition', 'diet']);
addF('Health and fitness', 'Exercise and training', ['workout', 'exercise', 'strength', 'gym']);
addF('Health and fitness', 'Yoga and mobility', ['yoga']);
addF('Technology', '', ['technology', 'tech', 'gadgets', 'hardware']);
addF('Technology', 'Cybersecurity', ['cybersecurity', 'infosec', 'security']);
addF('Programming and AI', '', ['programming', 'coding', 'software', 'computer science', 'computing', 'systems', 'devops', 'web dev']);
addF('Programming and AI', 'AI and ML', ['ai', 'machine learning', 'deep learning', 'ml', 'data science']);
addF('Engineering', '', ['engineering', 'electronics', 'mechanical', 'civil engineering', 'electrical engineering']);
addF('Maths', '', ['maths', 'math', 'mathematics']);
addF('Maths', 'Calculus and analysis', ['calculus', 'analysis']);
addF('Maths', 'Algebra', ['algebra', 'linear algebra']);
addF('Maths', 'Probability and statistics', ['statistics', 'probability']);
addF('Maths', 'Geometry and topology', ['geometry', 'topology']);
addF('Maths', 'Number theory', ['number theory']);
addF('History', '', ['history', 'historical', 'archaeology']);
addF('History', 'World history', ['world history']);
addF('History', 'Indian history', ['indian history']);
addF('Biography', '', ['biographies', 'biography']);
addF('Biography', 'Memoir', ['memoirs', 'memoir', 'autobiography', 'autobiographies']);
addF('Politics', '', ['politics', 'polity', 'geopolitics', 'governance', 'public policy', 'civics', 'international relations']);
addF('Law', '', ['law', 'legal', 'constitution', 'constitutional', 'jurisprudence', 'statutes']);
addF('Religion', '', ['religion', 'religious', 'theology', 'scripture', 'scriptures']);
addF('Religion', 'Spirituality', ['spirituality', 'spiritual']);
addF('Religion', 'Mythology', ['mythology', 'myths']);
addF('Religion', 'Hinduism', ['hinduism', 'vedanta', 'dharma']);
addF('Religion', 'Buddhism', ['buddhism', 'zen']);
addF('Religion', 'Islam', ['islam']);
addF('Religion', 'Christianity', ['christianity']);
addF('Fiction', '', ['fiction', 'novel', 'novels', 'literature', 'stories', 'drama', 'plays']);
addF('Fiction', 'Short stories', ['short stories']);
addF('Fiction', 'Sci-fi', ['sci fi', 'scifi', 'science fiction']);
addF('Fiction', 'Fantasy', ['fantasy']);
addF('Fiction', 'Mystery and thriller', ['mystery', 'thriller', 'crime']);
addF('Fiction', 'Romance', ['romance']);
addF('Fiction', 'Classics', ['classics']);
addF('Poetry', '', ['poetry', 'poems', 'verse']);
addF('Comics', '', ['comics', 'comic', 'graphic novels', 'graphic novel']);
addF('Comics', 'Manga', ['manga', 'anime', 'manhwa', 'pokemon']);
addF('Children', '', ['children', 'childrens', 'kids', 'young adult', 'ya', 'picture books', 'bedtime']);
addF('Games and hobbies', '', ['games', 'gaming', 'video games', 'puzzles', 'hobbies', 'dnd', 'rpg', 'minecraft', 'board games']);
addF('Art and design', '', ['art', 'arts', 'design', 'art and design', 'architecture', 'photography', 'ux', 'ui']);
addF('Music', '', ['music', 'musical', 'sheet music', 'guitar', 'piano']);
addF('Travel', '', ['travel', 'travelogue', 'travelogues', 'guidebooks', 'guides']);
addF('Cooking', '', ['cooking', 'cookbooks', 'cookbook', 'recipes', 'food', 'baking', 'culinary']);
addF('Nature', '', ['nature', 'wildlife', 'ecology', 'environment', 'gardening', 'botany', 'birding']);
addF('Sports', '', ['sports', 'sport', 'cricket', 'football', 'soccer', 'chess', 'running', 'athletics']);
addF('Parenting and relationships', '', ['parenting', 'relationships', 'marriage', 'family', 'couples']);
addF('Education and exams', '', ['education', 'exams', 'exam prep', 'test prep', 'upsc', 'gmat', 'gre', 'sat', 'jee', 'neet', 'cat prep']);
addF('Language and writing', '', ['writing', 'language', 'languages', 'linguistics', 'grammar', 'rhetoric']);
addF('Research papers', '', ['research papers', 'research paper', 'academic papers', 'papers', 'arxiv', 'preprints', 'journal articles', 'working papers']);

// Lexicon: [shelf, strong(3), medium(2), light(1)]
const LEX = [
  ['Finance',
    'finance|financial statement|balance sheet|income statement|cash flow statement|valuation|discounted cash flow|dcf|ebitda|ebit|wacc|capm|cagr|roce|roe|eps|peratio|pandl|fando|sandp|nifty|sensex|sebi|nse|bse|zerodha|demat|mutual fund|systematic investment plan|sip|nav|aum|nbfc|npa|gnpa|crar|net interest margin|casa|equity research|value investing|technical analysis|options trading|futures trading|black scholes|derivatives pricing|hedging|stop loss|candlestick|brokerage|credit risk|fixed income|bond yield|sovereign bond|corporate bond|treasury bond|government bond|dividend yield|price to earnings|price to book|enterprise value|free cash flow|working capital|current assets|current liabilities|accounts receivable|accounts payable|cash and profit|capital allocation|cost of capital|capital structure|capital expenditure|capex|capital gains|income tax|gst|chartered accountant|chartered financial analyst|cfa|frm|financial risk manager|ca final|ca inter|icai|ifrs|gaap|ind as|audited financial|book value|intrinsic value|margin of safety|short selling|margin call|order book|stock market|stock exchange|stock option|stock picking|common stock|bear market|bull market|capital market|money market|investment bank|investment banking|portfolio management|asset allocation|risk adjusted return|expected return|rate of return|return on equity|return on capital|compound interest|personal finance|wealth management|private equity|hedge fund|index fund|etf|ipo|fpo|qip|fii|dii|insider trading|shareholder letter|financial accounting|corporate finance|quantitative finance|bitcoin|cryptocurrency|cryptocurrencies|defi|ethereum|option pricing|implied volatility|volatility skew|credit spread',
    'investing|investor|trading|trader|accounting|portfolio|dividend|equity|equities|shareholder|shareholders|broker|underwriting|liquidation|solvency|insolvency|leverage|amortisation|amortization|depreciation|receivables|payables|accrual|auditor|audit|actuarial|annuity|mortgage|collateral|refinancing|securitization|volatility|arbitrage|straddle|strangle|iron condor|covered call|put option|call option|strike price|expiry|lot size|margin|bullish|bearish|breakout|drawdown|sharpe ratio|alpha|beta|benchmark|rebalancing|compounding|fiduciary|custodian|depository|credit score|taxation|deduction|balance|ledger|profit and loss|net profit|operating profit|gross margin|net margin|revenue growth|market cap|market capitalization|midcap|smallcap|largecap|bluechip|rupee|lakh crore|basis points|bps|rich|money|wealth|budgeting|retirement planning',
    'asset|assets|liability|liabilities|debt|credit|loan|lending|deposit|deposits|savings|retirement|insurance|premium|payout|yield|cashflow|earnings|profit|loss|tax|fiscal|treasury|currency|forex|commodity|gold|bullion'
  ],
  ['Economics',
    'economics|macroeconomics|microeconomics|econometrics|monetary policy|fiscal policy|central bank|reserve bank of india|rbi|federal reserve|repo rate|reverse repo|cash reserve ratio|statutory liquidity ratio|gdp|gross domestic product|gnp|inflation|deflation|stagflation|hyperinflation|balance of payments|current account deficit|fiscal deficit|exchange rate|purchasing power parity|trade theory|comparative advantage|absolute advantage|free trade|protectionism|supply and demand|price elasticity|marginal utility|diminishing returns|game theory|nash equilibrium|pareto efficiency|market failure|public goods|externality|externalities|asymmetric information|moral hazard|adverse selection|monopoly|oligopoly|monopsony|perfect competition|keynesian|monetarism|phillips curve|is lm|solow model|gini coefficient|income inequality|development economics|behavioral economics|behavioural economics|welfare economics|international trade|labor market|labour market|free market|world bank|international monetary fund|imf|world trade organization|wto|niti aayog|five year plan|industrial policy|economic growth|economic development|business cycle|recession|depression|liquidity trap|quantitative easing|open market operations|interest rate policy|taylor rule|aggregate demand|aggregate supply|human capital|economic history|political economy',
    'economist|economists|macroeconomic|microeconomic|economic|economy|economies|tariff|tariffs|subsidy|subsidies|quota|quotas|unemployment|employment|wages|productivity|consumption|savings rate|capitalism|socialism|mercantilism|neoliberalism|austerity|stimulus|devaluation|appreciation|sovereign debt|public debt|central banking|price level|consumer price index|cpi|wpi|producer price|output gap|multiplier|equilibrium|scarcity|opportunity cost|incentive|incentives|allocation|redistribution|poverty|globalization|globalisation|industrialization|urbanization|demographics|remittances|foreign direct investment|fdi',
    'trade|export|exports|import|imports|output|demand|supply|sector|growth|policy|prices|pricing|wealth|income|prosperity|crisis'
  ],
  ['Business',
    'business model|business strategy|corporate strategy|competitive advantage|management|marketing|entrepreneurship|entrepreneur|startup|startups|venture capital|seed round|series a|pitch deck|product management|product manager|product market fit|go to market|customer acquisition|sales funnel|conversion rate|brand strategy|branding|market share|target market|value proposition|supply chain|operations management|human resources|organizational culture|organisational culture|change management|project management|lean startup|agile methodology|scrum|kanban|design thinking|porter five forces|swot analysis|okr|kpi|b2b|b2c|saas|unit economics|churn rate|lifetime value|growth hacking|digital marketing|content marketing|social media marketing|public relations|advertising|merchandising|franchising|ecommerce|omnichannel|pricing strategy|negotiation|mergers and acquisitions|corporate governance|board of directors|harvard business review|case study|mckinsey|management consulting|leadership|executive|ceo|cfo|coo|cto|founder|cofounder|mba|theory of constraints|lean manufacturing',
    'manager|managers|managerial|organization|organisation|organizational|corporate|enterprise|company|companies|firm|firms|customer|customers|client|clients|consumer|consumers|sales|selling|revenue|pipeline|prospect|onboarding|retention|competitor|competitors|competition|disruption|innovation|scalable|scalability|bootstrap|bootstrapping|incubator|accelerator|mentor|teamwork|hiring|recruiting|talent|performance review|delegation|stakeholder|stakeholders|vendor|supplier|procurement|inventory|logistics|warehousing|distribution|retail|wholesale|commercial|franchise|monetization|business plan|roadmap|quarter|quarterly',
    'strategy|strategic|brand|product|service|team|culture|growth|profit|launch|pitch|deal|firm|office|workplace|career'
  ],
  ['Philosophy',
    'philosophy|philosophical|philosopher|philosophers|metaphysics|epistemology|ontology|ontological|ethics|ethical|moral philosophy|metaethics|normative ethics|aesthetics|phenomenology|existentialism|existentialist|stoicism|stoic|stoics|utilitarianism|deontology|deontological|consequentialism|virtue ethics|rationalism|empiricism|idealism|materialism|dualism|monism|solipsism|nihilism|absurdism|pragmatism|determinism|free will|compatibilism|dialectics|dialectical|syllogism|propositional logic|predicate logic|fallacy|categorical imperative|will to power|pure reason|practical reason|state of nature|social contract|veil of ignorance|trolley problem|ship of theseus|allegory of the cave|cogito ergo sum|qualia|philosophy of mind|philosophy of language|philosophy of science|political philosophy|continental philosophy|analytic philosophy|nyaya|vaisheshika|samkhya|charvaka|mimamsa|socratic method|scholasticism|neoplatonism|epicureanism|cynicism|skepticism|scepticism|relativism|humanism|postmodernism|structuralism|deconstruction',
    'morality|moral|immoral|virtue|virtues|vice|truth|knowledge|belief|justified|proposition|premise|conclusion|deduction|induction|inference|axiomatic|paradox|dilemma|transcendental|noumenon|phenomenon|teleology|teleological|causality|essence|existence|being|nothingness|absurd|authenticity|alienation|eudaimonia|ataraxia|logos|nous|telos|aporia|hermeneutics|semiotics|epistemic|normative|subjective|objective|consciousness|intentionality|thought experiment|rationality|irrationality|wisdom|contemplation|treatise|dialogue|dialogues|meditations',
    'logic|meaning|purpose|good|evil|mind|soul|reality|humanity|freedom|duty|rights|justice'
  ],
  ['Psychology',
    'psychology|psychological|psychologist|psychologists|cognitive psychology|behavioral psychology|behavioural psychology|social psychology|developmental psychology|clinical psychology|abnormal psychology|evolutionary psychology|positive psychology|psychoanalysis|psychoanalytic|psychotherapy|psychotherapist|psychiatry|cognitive bias|cognitive dissonance|heuristics|confirmation bias|anchoring bias|availability heuristic|prospect theory|loss aversion|framing effect|system 1|system 2|classical conditioning|operant conditioning|pavlovian|attachment theory|defense mechanism|defence mechanism|repression|projection|sublimation|unconscious|subconscious|archetype|archetypes|collective unconscious|shadow self|ego|superego|id|oedipus complex|trauma|ptsd|post traumatic|anxiety disorder|panic disorder|major depression|bipolar disorder|schizophrenia|borderline personality|narcissistic|autism spectrum|adhd|obsessive compulsive|ocd|dsm|cognitive behavioral therapy|cbt|dialectical behavior|emdr|neuropsychology|neuroplasticity|dopamine|serotonin|amygdala|prefrontal cortex|hippocampus|working memory|long term memory|short term memory|perception|sensation|conditioned response|milgram|stanford prison|conformity|obedience|bystander effect|emotional intelligence|personality traits|big five|introversion|introverts|extroversion|myers briggs|iq|psychometrics|mental model',
    'cognition|cognitive|behavior|behaviour|behavioral|behavioural|emotion|emotions|emotional|empathy|motivation|intrinsic|extrinsic|memory|recall|forgetting|attention|learning|reinforcement|punishment|stimulus|stimuli|response|habit loop|addiction|compulsion|phobia|neurosis|psychosis|hallucination|delusion|depression|depressive|anxiety|anxious|stress|burnout|resilience|coping|grief|mourning|self esteem|self efficacy|identity|personality|temperament|childhood|adolescence|therapy|therapist|counseling|counselling|mental health|wellbeing|mindset|intuition|decision making|judgment|judgement|bias|biases|stereotype|prejudice|persuasion|social influence',
    'mind|brain|mental|feeling|feelings|thought|thoughts|mood|dream|dreams|fear|anger|happiness|joy|sadness|lonely|loneliness'
  ],
  ['Self-help',
    'self help|self improvement|personal development|personal growth|atomic habits|habit building|habit stacking|habit tracker|morning routine|evening routine|time management|productivity|deep work|getting things done|pomodoro|procrastination|overcome procrastination|goal setting|smart goals|willpower|self discipline|self mastery|self confidence|build confidence|boost confidence|public speaking|communication skills|how to win friends|influence people|charisma|assertiveness|boundaries|emotional mastery|mindfulness|meditation practice|gratitude journal|journaling|declutter|minimalism|ikigai|kaizen|growth mindset|grit|life hacks|daily routine|focus|laser focus|flow state|digital minimalism|dopamine detox|burnout recovery|work life balance|stress management|anger management|positive thinking|affirmations|visualization|law of attraction|manifestation|inner peace|find your purpose|find your why|stop worrying|overthinking|stop overthinking|seven habits|7 habits|four hour workweek|subtle art|think and grow rich|power of habit|power of now|48 laws of power|compound effect|miracle morning|essentialism|make time|tiny habits|cant hurt me|ego is the enemy|obstacle is the way|daily stoic',
    'habits|habit|routine|routines|productive|procrastinate|discipline|disciplined|mindful|gratitude|affirmation|checklist|workbook|actionable|takeaway|takeaways|transform|transformation|breakthrough|unlock|unleash|mastery|supercharge|level up|step by step|practical guide|life changing|success|successful|fulfillment|fulfilment|happiness|happy|clarity|calm|serene|simplify|prioritize|priorities|distraction|distractions|multitasking|motivation|motivated|inspire|inspiration|empower|empowerment|potential|limitless|resilient|confident|courage|fearless',
    'goal|goals|plan|daily|better|improve|change|life|focus|calm|peace|joy|tips|guide|steps|rules|principles|secrets'
  ],
  ['Science',
    'physics|quantum mechanics|quantum physics|quantum field|quantum entanglement|quantum state|relativity|general relativity|special relativity|spacetime|thermodynamics|entropy|electromagnetism|electromagnetic|particle physics|standard model|higgs boson|quark|lepton|photon|electron|proton|neutron|nuclear physics|nuclear power|nuclear fusion|fission|astrophysics|astronomy|cosmology|big bang|black hole|dark matter|dark energy|supernova|nebula|exoplanet|galaxy|galaxies|solar system|chemistry|organic chemistry|inorganic chemistry|physical chemistry|biochemistry|periodic table|molecule|molecules|molecular|chemical bond|covalent bond|ionic bond|hydrogen bond|catalyst|enzyme|polymer|stoichiometry|acid base|oxidation|reduction|electrochemistry|biology|molecular biology|cell biology|evolutionary biology|natural selection|darwinian|genetics|genome|genomics|dna|rna|mrna|crispr|chromosome|mutation|heredity|photosynthesis|cellular respiration|mitochondria|ribosome|protein folding|stem cell|cell division|mitosis|meiosis|eukaryotic|prokaryotic|microbiology|virology|bacteriology|geology|plate tectonics|seismology|volcanology|mineralogy|paleontology|fossil|fossils|oceanography|meteorology|scientific method|hypothesis|experimental|optics|acoustics|fluid dynamics|aerodynamics|nanotechnology|biotechnology',
    'science|scientific|scientist|scientists|laboratory|experiment|experiments|atom|atoms|atomic|isotope|ion|ions|compound|reaction|reactions|element|elements|crystal|plasma|gravity|gravitational|velocity|acceleration|momentum|wavelength|frequency|spectrum|radiation|radioactive|magnetic|electric|voltage|current|laser|telescope|microscope|planet|planets|star|stars|orbit|orbital|comet|asteroid|universe|cosmos|species|organism|organisms|evolution|evolve|adaptation|bacteria|virus|fungi|algae|tissue|membrane|nucleus|gene|genes|genetic|allele|phenotype|genotype|atmosphere|lithosphere|glacier|erosion|sediment|strata',
    'energy|matter|force|mass|light|heat|sound|wave|waves|field|space|time|earth'
  ],
  ['Medicine',
    'medicine|medical|clinical|clinical trial|randomized controlled|placebo|pathology|pathophysiology|pharmacology|pharmacokinetics|pharmacodynamics|anatomy|gross anatomy|physiology|cardiology|neurology|oncology|hematology|haematology|endocrinology|gastroenterology|nephrology|pulmonology|rheumatology|dermatology|ophthalmology|otolaryngology|orthopedics|orthopaedics|pediatrics|paediatrics|obstetrics|gynecology|gynaecology|urology|anesthesiology|radiology|immunology|epidemiology|public health|internal medicine|emergency medicine|family medicine|surgery|surgical|surgeon|diagnosis|differential diagnosis|prognosis|etiology|aetiology|symptomatology|biopsy|autopsy|chemotherapy|radiotherapy|immunotherapy|antibiotic|antibiotics|antiviral|analgesic|anesthetic|vaccine|vaccination|immunization|dosage|prescription|contraindication|side effects|adverse effects|hypertension|hypotension|diabetes mellitus|myocardial infarction|arrhythmia|atherosclerosis|stroke|aneurysm|embolism|thrombosis|pneumonia|asthma|copd|tuberculosis|malaria|dengue|hepatitis|cirrhosis|pancreatitis|renal failure|carcinoma|sarcoma|leukemia|lymphoma|melanoma|metastasis|tumor|tumour|malignant|benign|sepsis|necrosis|ischemia|inflammation|autoimmune|allergy|anaphylaxis|blood cell|cancer cell|t cell|antibody|antibodies|antigen|hemoglobin|cholesterol|insulin|thyroid|mri|ct scan|ultrasound|ecg|ekg|eeg|endoscopy|laparoscopy|icu|intensive care|mbbs|harrisons|grays anatomy|lancet|nejm',
    'doctor|doctors|physician|physicians|nurse|nursing|hospital|clinic|patient|patients|ward|outpatient|inpatient|symptom|symptoms|syndrome|disease|diseases|disorder|illness|infection|infectious|contagious|chronic|acute|congenital|hereditary|lesion|ulcer|fracture|hemorrhage|haemorrhage|edema|oedema|fever|nausea|fatigue|pain|ache|swelling|rash|cough|bleeding|wound|heal|healing|recovery|rehabilitation|treatment|therapy|medication|drug|drugs|pill|tablet|capsule|injection|intravenous|oral|topical|dose|regimen|screening|prevention|preventive|hygiene|sanitation|organ|organs|heart|lung|lungs|liver|kidney|kidneys|stomach|intestine|colon|pancreas|spleen|artery|vein|capillary|nerve|spine|bone|blood|serum|plasma|urine',
    'care|cure|sick|ill|body|checkup|scan|pulse|pressure'
  ],
  ['Health and fitness',
    'health and fitness|strength training|weight training|barbell training|resistance training|bodybuilding|calisthenics|powerlifting|crossfit|hypertrophy|workout|workouts|cardio|aerobic|anaerobic|vo2 max|interval training|hiit|mobility training|stretching|flexibility|yoga practice|pilates|nutrition|macronutrients|micronutrients|calories|caloric deficit|ketogenic|keto diet|intermittent fasting|plant based diet|mediterranean diet|gut health|microbiome|longevity|healthspan|lifespan|sleep hygiene|circadian rhythm|rem sleep|deep sleep|insomnia|sleep deprivation|fat loss|weight loss|muscle growth|muscle building|protein intake|metabolic health|blood sugar|glucose spike|breathwork|cold plunge|sauna',
    'fitness|exercise|exercises|gym|barbell|dumbbell|squat|deadlift|bench press|pullup|pushup|plank|posture|core strength|endurance|stamina|conditioning|athletic|diet|dieting|dietary|protein|carbohydrates|carbs|fats|fiber|fibre|vitamins|minerals|supplements|hydration|fasting|sleep|sleeping|rest|recovery|wellness|wellbeing|healthy living|healthy eating|metabolism|obesity|overweight|bmi|belly fat|aging|ageing|anti aging|breath|breathing',
    'health|healthy|fit|body|muscle|weight|eat|eating|food|sleep|energy|active'
  ],
  ['Technology',
    'technology|semiconductor|semiconductors|microprocessor|microchip|chip war|foundry|tsmc|lithography|cpu|gpu|fpga|vlsi|hardware|consumer electronics|smartphone|smartphones|telecommunications|telecom|5g|fiber optic|satellite internet|information empire|internet history|tech industry|big tech|social media|surveillance capitalism|cybersecurity|infosec|cryptography|encryption|decryption|public key|hash function|firewall|vulnerability|penetration testing|malware|ransomware|zero day|phishing|blockchain|smart contract|quantum computing|virtual reality|augmented reality|metaverse|autonomous vehicles|self driving|3d printing|internet of things|iot|tech giant|dot com',
    'technological|silicon|transistor|transistors|chip|chips|digital|internet|cyber|bandwidth|router|switch|ethernet|wifi|bluetooth|wireless|cellular|broadband|gadget|gadgets|device|devices|platform|platforms|privacy|surveillance|hackers|hacking|cyberattack|network|networks|protocol|telecom|media empire|streaming|innovation',
    'tech|online|electronic|virtual|screen|digital|data'
  ],
  ['Programming and AI',
    'computer science|software engineering|software architecture|programming|computer program|dynamic programming|functional programming|object oriented|algorithm|algorithms|data structure|data structures|big o|time complexity|database|databases|relational database|sql|nosql|postgresql|mysql|mongodb|redis|sqlite|distributed systems|microservices|monolith|cloud computing|aws|azure|gcp|kubernetes|docker|containerization|virtualization|linux|unix|kernel|operating system|operating systems|file system|concurrency|multithreading|deadlock|mutex|semaphore|compiler|compilers|interpreter|assembler|bytecode|tcpip|http|https|dns|tls|ssl|websocket|api|rest api|graphql|grpc|rpc|machine learning|deep learning|neural network|neural networks|transformer|language model|llm|large language model|artificial intelligence|natural language processing|computer vision|reinforcement learning|gradient descent|backpropagation|pytorch|tensorflow|scikit|python|javascript|typescript|rust|golang|java|cplusplus|csharp|html|css|react|nodejs|git|github|devops|ci cd|frontend|backend|fullstack|debugging|refactoring|unit testing|test driven|design patterns|clean code|pragmatic programmer|coding interview|leetcode|system design',
    'software|developer|developers|programmer|programmers|coder|coding|codebase|source code|syntax|runtime|framework|library|package|module|dependency|server|client|browser|endpoint|payload|json|xml|yaml|binary|hexadecimal|bit|byte|latency|throughput|caching|cache|sharding|replication|consensus|raft|paxos|load balancer|proxy|gateway|packet|storage|heap|stack|pointer|garbage collection|thread|process|socket|shell|terminal|bash|command line|script|scripting|deploy|deployment|pipeline|monitoring|logging|telemetry|scalability|reliability|availability|fault tolerance|query|index|schema|migration|transaction|acid|dataset|training|inference|token|embedding|prompt|computing|computer|computers|app|mobile|android|ios',
    'code|program|data|system|systems|tool|interface|cloud'
  ],
  ['Engineering',
    'mechanical engineering|civil engineering|electrical engineering|chemical engineering|aerospace engineering|structural engineering|industrial engineering|materials science|materials engineering|control systems|control theory|signal processing|digital signal processing|analog circuits|electric circuits|power systems|power electronics|electromechanical|embedded systems|firmware|microcontroller|arduino|pcb design|cad|finite element|fea|strength of materials|mechanics of materials|solid mechanics|fluid mechanics|heat transfer|mass transfer|machine design|kinematics|dynamics of machinery|structural analysis|reinforced concrete|steel structures|geotechnical|soil mechanics|surveying|hydraulics|hydrology|transportation engineering|process engineering|reaction engineering|unit operations|aerodynamics|propulsion|orbital mechanics|flight dynamics|robotics|mechatronics|plc|scada|automation engineering|manufacturing processes|metallurgy|welding|machining|hvac',
    'engineering|engineer|engineers|circuit|circuits|resistor|capacitor|inductor|amplifier|oscillator|voltage|ampere|ohm|kirchhoff|transformer|motor|generator|turbine|compressor|pump|valve|beam|truss|cantilever|stress|strain|tensile|shear|bending moment|torsion|buckling|fatigue|alloy|steel|concrete|bridge|dam|tunnel|aircraft|rocket|engine|gear|bearing|shaft|piston|hydraulic|pneumatic|sensor|actuator|feedback loop|pid controller|blueprint|schematic|tolerance|fabrication',
    'structure|structures|design|machine|load|force|pressure|flow|material|build'
  ],
  ['Maths',
    'mathematics|mathematical|maths|math|algebra|linear algebra|abstract algebra|boolean algebra|calculus|multivariable calculus|vector calculus|stochastic calculus|real analysis|complex analysis|functional analysis|numerical analysis|harmonic analysis|topology|algebraic topology|differential topology|geometry|euclidean|non euclidean|analytic geometry|differential geometry|algebraic geometry|projective geometry|trigonometry|differential equation|differential equations|partial differential|ordinary differential|number theory|prime number|prime numbers|riemann hypothesis|fermat|combinatorics|graph theory|probability theory|bayesian|bayes theorem|markov chain|monte carlo|central limit theorem|law of large numbers|random variable|probability distribution|normal distribution|poisson|binomial|gaussian|statistics|statistical|statistical model|inferential statistics|regression|linear regression|logistic regression|hypothesis testing|p value|confidence interval|variance|standard deviation|covariance|correlation|anova|theorem|lemma|corollary|proof|qed|axiom|axioms|postulate|conjecture|vector space|eigenvalue|eigenvalues|eigenvector|eigenvectors|matrix|matrices|determinant|tensor|hilbert space|banach space|manifold|integral|integrals|integration|differentiation|derivative|derivatives|partial derivative|gradient|divergence|curl|laplacian|fourier transform|fourier series|laplace transform|taylor series|power series|convergence|group theory|ring theory|field theory|galois theory|homomorphism|isomorphism|set theory|cardinality|countable|uncountable|ordinal|cardinal|category theory|functor|mathematical logic|godel|incompleteness|diophantine|modular arithmetic|polynomial|polynomials|quadratic|logarithm|exponential|factorial|permutation|combination|fractal|chaos theory',
    'mathematician|mathematicians|equation|equations|formula|formulas|formulae|function|functions|variable|variables|constant|coefficient|exponent|radical|fraction|ratio|proportion|inequality|inequalities|identity|expression|series|sequence|limit|limits|infinity|infinite|finite|continuous|discontinuous|differentiable|integrable|linear|nonlinear|symmetric|asymmetric|orthogonal|orthonormal|scalar|vector|vectors|dot product|cross product|norm|metric|distance|angle|triangle|polygon|circle|sphere|parabola|ellipse|hyperbola|tangent|secant|sine|cosine|cos|sin|tan|radian|pi|euler|fibonacci|golden ratio|prime|integer|integers|rational|irrational|real number|complex number|imaginary|subset|union|intersection|bijection|injection|surjection|domain|codomain|range|graph|vertex|vertices|edge|edges|tree|cycle|planar|probability|sample|population|mean|median|mode|percentile|quartile|histogram|scatter|chi square|t test|z score|optimization|convex|simplex|linear programming|numerical|approximation|interpolation',
    'number|numbers|count|sum|root|square|cube|zero|curve|line|plane|point|set|solve|solution|calculate|calculation'
  ],
  ['History',
    'history|historian|historians|historical|historiography|ancient history|medieval|middle ages|modern history|world history|indian history|prehistory|prehistoric|archaeology|archaeological|archaeologist|civilization|civilizations|empire|empires|dynasty|dynasties|kingdom|kingdoms|sultanate|caliphate|colonialism|colonial|imperialism|imperial|decolonization|partition of india|independence movement|indian independence|freedom struggle|quit india|swadeshi|sepoy mutiny|1857|british raj|east india company|mughal|mughals|maurya|mauryan|ashoka|gupta empire|chola|pandya|pallava|maratha|marathas|vijayanagara|delhi sultanate|indus valley|harappan|mohenjo daro|vedic period|magadha|roman empire|roman republic|ancient greece|byzantine|ottoman|persian empire|mesopotamia|sumerian|babylonian|ancient egypt|pharaoh|ming dynasty|qing dynasty|han dynasty|tang dynasty|tokugawa|meiji|feudalism|renaissance|reformation|enlightenment|industrial revolution|french revolution|american revolution|russian revolution|world war|first world war|second world war|cold war|holocaust|crusades|silk road|age of exploration|transatlantic|slave trade|abolition|magna carta|treaty of versailles|peloponnesian|punic wars|napoleonic|victorian|elizabethan|tudor|habsburg|tsar|czar|chronicle|chronicles|archive|archives|primary source|oral history|military history|art of war|warfare',
    'century|centuries|era|epoch|age|period|antiquity|ancient|classical|bronze age|iron age|stone age|neolithic|paleolithic|bc|bce|ad|ce|monarch|monarchy|king|queen|emperor|empress|sultan|raja|maharaja|nawab|peshwa|viceroy|governor general|conquest|invasion|invader|battle|battles|siege|treaty|armistice|rebellion|revolt|uprising|mutiny|revolution|revolutionary|colony|colonies|settlement|settlers|migration|diaspora|expedition|voyage|explorer|excavation|artifact|artefact|inscription|inscriptions|manuscript|chronology|lineage|succession|throne|crown|nobility|aristocracy|peasant|peasantry|serf|serfdom|feudal|guild|merchant|trade route|famine|plague|black death|postwar|prewar|interwar|annexation|sovereign|senate|consulate|tribes|tribal|indigenous',
    'past|war|wars|army|soldiers|ruler|rulers|reign|rule|ruled|founded|conquered|collapsed|legacy|heritage|tradition|ancestors|origin|origins'
  ],
  ['Biography',
    'biography|biographies|biographer|autobiography|autobiographical|memoir|memoirs|life story|personal memoir|intimate portrait|a biography of|diaries|letters of|reminiscences|my life|my story|my experiments with truth|long walk to freedom|wings of fire|steve jobs|elon musk|leonardo da vinci|einstein his life|benjamin franklin an american life|educated a memoir|becoming|born a crime|glass castle|i know why the caged bird sings|diary of a young girl|anne frank|shoe dog',
    'childhood|upbringing|birthplace|early life|youth|family tree|biographical|portrait of|life and times|years of|growing up|remembering|recollections|confessions|autobiographer|profile|legacy|obituary|eulogy',
    'life|born|died|father|mother|parents|brother|sister|career|memories|story|diary'
  ],
  ['Politics',
    'politics|political|political science|political theory|geopolitics|geopolitical|diplomacy|diplomatic|foreign policy|international relations|parliament|parliamentary|lok sabha|rajya sabha|legislature|legislative|federalism|separation of powers|checks and balances|executive power|democracy|democratic|democracies|authoritarianism|totalitarianism|dictatorship|fascism|communism|marxism|liberalism|conservatism|libertarianism|nationalism|populism|secularism|sovereignty|nation state|welfare state|police state|election|elections|electoral|suffrage|ballot|constituency|coalition|opposition|party system|public policy|public administration|governance|bureaucracy|indian polity|panchayati raj|article 370|uniform civil code|reservation policy|arthashastra|united nations|security council|nato|european union|g20|brics|saarc|sanctions|soft power|realpolitik|prisoners of geography|clash of civilizations|end of history',
    'government|minister|ministry|cabinet|prime minister|president|governor|senator|congress|assembly|mayor|municipal|civic|civics|citizen|citizenship|voter|voters|voting|campaign|manifesto|referendum|impeachment|veto|filibuster|lobbying|ideology|ideological|left wing|right wing|centrist|progressive|conservative|radical|reform|welfare|policy|policies|regime|coup|insurgency|terrorism|nuclear deterrence|alliance|embassy|ambassador|summit|bilateral|multilateral|border|territory|annex|politician|politicians|senate|republic|parliamentarian',
    'rights|freedom|liberty|equality|public|nation|national|country|countries|leader|leaders|vote|authority|council'
  ],
  ['Law',
    'constitutional law|international law|common law|civil law|criminal law|corporate law|contract law|tort law|property law|administrative law|environmental law|family law|tax law|patent law|copyright law|intellectual property|jurisprudence|jurisdiction|judiciary|judicial|judicial review|supreme court|high court|magistrate|tribunal|statute|statutory|legislation|bill of rights|parliamentary bill|legislative bill|money bill|finance bill|amendment bill|act of parliament|indian penal code|ipc|bharatiya nyaya sanhita|crpc|cpc|evidence act|contract act|companies act|insolvency and bankruptcy|ibc|writ|habeas corpus|mandamus|certiorari|plaintiff|defendant|prosecution|prosecutor|defense counsel|verdict|acquittal|conviction|bail|indictment|subpoena|affidavit|arbitration|litigation|lawyer|advocate|attorney|solicitor|barrister|case law|precedent|concept of law|rule of law|legal theory|legal system|constitution of india',
    'law|laws|legal|illegal|lawful|unlawful|court|courts|judge|judges|justice|bench|bar|counsel|ruling|appeal|appellate|petition|petitioner|respondent|injunction|decree|ordinance|regulation|regulations|regulatory|compliance|liability|negligence|defamation|fraud|felony|misdemeanor|offence|offense|penalty|sentence|imprisonment|parole|amendment|constitution|constitutional|human rights|trial|jury|testimony|witness|contract|clause|statutes',
    'rights|court|rule|rules|order|claim|dispute|case'
  ],
  ['Religion',
    'religion|religious|theology|theological|theologian|scripture|scriptures|sacred text|gospel|gospels|sermon|sermons|prayer|prayers|worship|liturgy|liturgical|sacrament|monastic|monastery|abbey|convent|pilgrimage|salvation|redemption|resurrection|incarnation|reincarnation|samsara|enlightenment|nirvana|moksha|kaivalya|dharma|karma|bhakti|jnana|advaita|vedanta|dvaita|vishishtadvaita|yoga sutra|yoga sutras|pranayama|samadhi|sadhana|tantra|mantra|yantra|puja|aarti|ashram|guru|swami|rishi|muni|sadhu|sannyasa|brahman|atman|maya|ishvara|hinduism|hindu|sanatana dharma|vaishnavism|shaivism|shaktism|buddhism|buddhist|theravada|mahayana|vajrayana|zen|bodhisattva|sangha|four noble truths|eightfold path|dhammapada|tripitaka|sutra|sutras|islam|islamic|muslim|quran|koran|hadith|sunnah|sharia|fiqh|tafsir|sufism|sufi|tawhid|ummah|ramadan|hajj|zakat|salat|imam|caliph|christianity|christian|catholic|protestant|orthodox|evangelical|anglican|baptist|bible|biblical|old testament|new testament|genesis|exodus|psalms|revelation|apostle|disciple|crucifixion|holy spirit|trinity|eucharist|baptism|judaism|jewish|torah|talmud|kabbalah|rabbi|synagogue|sabbath|kosher|sikhism|sikh|guru granth sahib|khalsa|gurdwara|jainism|jain|tirthankara|ahimsa|anekantavada|taoism|taoist|tao te ching|confucianism|shinto|zoroastrianism|bhagavad gita|upanishads|upanishad|vedas|veda|rigveda|yajurveda|samaveda|atharvaveda|ramayana|mahabharata|purana|puranas|bhagavata|spiritual practice|mysticism|mystic|devotion|devotional|mythology|greek myths|norse mythology|hindu mythology|mythos|olympians|pantheon',
    'god|gods|goddess|divine|deity|deities|almighty|creator|lord|heaven|heavenly|hell|afterlife|soul|souls|spiritual|spirituality|sacred|holy|blessed|blessing|grace|mercy|sin|sins|sinner|repentance|forgiveness|faith|faithful|believer|creed|dogma|doctrine|heresy|blasphemy|prophet|prophets|messiah|saint|saints|angel|angels|demon|demons|miracle|miracles|parable|psalm|hymn|chant|chanting|ritual|rituals|ceremony|offering|sacrifice|fasting|meditation|contemplation|ascetic|asceticism|celibacy|monk|nun|priest|pastor|bishop|pope|clergy|church|cathedral|chapel|mosque|masjid|temple|mandir|shrine|altar|pulpit|sect|denomination|ecumenical|interfaith|atheism|agnosticism|theism|monotheism|polytheism|pantheism|myth|myths|mythic|legend|legends|zeus|odin|thor|shiva|vishnu|krishna|rama|buddha',
    'pray|bless|praise|eternal|immortal|celestial|peace|compassion|charity|humility|piety|devout|reverence'
  ],
  ['Fiction',
    'a novel|short stories|collected stories|complete stories|literary fiction|science fiction|scifi|fantasy novel|mystery novel|crime novel|detective novel|thriller|historical fiction|romance novel|dystopian|cyberpunk|space opera|epic fantasy|urban fantasy|magical realism|novella|bildungsroman|trilogy|chronicles of|tales of|prologue|epilogue|dramatis personae|act i|act ii|scene i|scene ii|screenplay|libretto|protagonist|antagonist',
    'novel|novels|fiction|fictional|story|stories|narrator|narrative|plot|chapter one|book one|part one|detective|murderer|suspect|alibi|wizard|sorcerer|dragon|elf|elves|dwarf|dwarves|goblin|vampire|werewolf|ghost|haunted|curse|enchanted|spaceship|starship|alien|aliens|android|cyborg|interstellar|quest|prophecy|knight|sword|castle|tavern|innkeeper|whispered|murmured|muttered|shrugged|frowned|glanced|stared|sighed|gasped|sobbing|wept|laughed|smirked|grinned|trembled|shivered|footsteps|doorway|corridor|moonlight|shadows|mist|twilight',
    'tale|tales|bedroom|kitchen|window|rain|wind|silence|darkness|voice|eyes|lips|hands|shoulders|heart|tears|smile|dream|secret|stranger|midnight'
  ],
  ['Poetry',
    'poetry|collected poems|selected poems|complete poems|book of poems|anthology of poems|poems|sonnets|haiku|ghazal|ghazals|rubaiyat|elegy|ode|odes|lyric poetry|epic poem|free verse|blank verse|iambic pentameter|spoken word|poetics|verse|stanza|stanzas|leaves of grass|milk and honey|gitanjali|the waste land|divine comedy|paradise lost|iliad|odyssey',
    'poem|poet|poets|poetic|rhyme|rhymes|rhythm|meter|metre|couplet|quatrain|ballad|ballads|limerick|lyrics|lyrical|canto|cantos|bard|muse|metaphor|imagery|anthology',
    'lines|song|songs|sing|beauty|sorrow|love|night|dawn'
  ],
  ['Comics',
    'comics|comic book|comic strip|graphic novel|graphic novels|manga|manhwa|manhua|anime|shonen|seinen|shojo|isekai|tankobon|superhero|superheroes|marvel comics|dc comics|batman|spider man|spiderman|x men|avengers|superman|iron man|mighty thor|thor comics|incredible hulk|wolverine|deadpool|watchmen|sandman|maus|persepolis|tintin|asterix|calvin and hobbes|peanuts|garfield|archie|amar chitra katha|tinkle|chacha chaudhary|suppandi|pokemon|pikachu|pokedex|charizard|ash ketchum|digimon|yu gi oh|naruto|one piece manga|dragon ball|goku|attack on titan|demon slayer|jujutsu kaisen|bleach manga|death note|berserk|chainsaw man|my hero academia|fullmetal alchemist|hunter x hunter|spy x family|doraemon|shinchan|chhota bheem',
    'comic|cartoon|cartoons|cartoonist|illustrator|panels|speech bubble|issue|volume|omnibus|webtoon|cosplay|villain|sidekick|cape|costume|trainer|pokeball|evolution|gym leader|kanto|johto|charizard|eevee|bulbasaur|squirtle|mewtwo',
    'hero|heroes|art|drawn|drawings|ink'
  ],
  ['Children',
    'childrens book|children book|picture book|picture books|bedtime story|bedtime stories|fairy tale|fairy tales|folktale|folktales|fable|fables|nursery rhyme|nursery rhymes|young adult|middle grade|chapter book|board book|coloring book|colouring book|activity book|kids book|books for kids|stories for kids|stories for children|panchatantra|jataka tales|akbar birbal|tenali rama|aesops fables|grimms fairy|hans christian andersen|alice in wonderland|alices adventures in wonderland|charlottes web|the little prince|winnie the pooh|peter pan|matilda|charlie and the chocolate factory|harry potter|percy jackson|chronicles of narnia|narnia|diary of a wimpy kid|cat in the hat|dr seuss|goodnight moon|very hungry caterpillar|where the wild things are|anne of green gables|secret garden|wind in the willows|treasure island|jungle book|malgudi schooldays|goosebumps|magic tree house|geronimo stilton|famous five|secret seven|nancy drew|hardy boys|enid blyton|roald dahl|ruskin bond|sudha murty|beatrix potter|peppa pig|paw patrol|disney princess|disney storybook|pixar storybook|frozen storybook|elsa and anna',
    'kids|children|child|storybook|bedtime|princess|prince|giant|ogre|fairy|fairies|magic|magical|talking animal|bunny|teddy|playground|treehouse|adventure|wonderland|narnia|hogwarts|toddler|preschool|kindergarten|ages 4|ages 5|ages 6|ages 7|ages 8|young readers|illustrated story',
    'little|young|boy|girl|school|friends|play|fun|animal|animals'
  ],
  ['Games and hobbies',
    'video game|video games|gaming|game guide|game strategy guide|game walkthrough|minecraft|roblox|zelda|legend of zelda|super mario|nintendo|playstation|xbox|esports|dungeons and dragons|dungeons & dragons|tabletop rpg|warhammer|magic the gathering|board game|board games|card game|poker strategy|texas holdem|contract bridge|sudoku|crossword|puzzle book|riddle book|brain teaser book|origami|knitting|crochet|woodworking|diy projects|magic tricks|lego|model making|collectibles|stamp collecting|coin collecting|trivia book|quiz book|guinness world records|fun facts',
    'gamer|gamers|gameplay|console|joystick|controller|dungeon|dice|quests|crafting|puzzle|puzzles|riddle|hobby|hobbies|collector|fandom|cheats|levels|bosses',
    'play|playing|fun|guide|rules|tricks|facts'
  ],
  ['Art and design',
    'art and design|art history|fine art|modern art|contemporary art|abstract art|impressionism|surrealism|cubism|baroque|renaissance art|graphic design|industrial design|product design|user experience|ux design|ui design|interaction design|typography|typeface|color theory|colour theory|composition|perspective drawing|oil painting|watercolor|watercolour|acrylic painting|sketching|figure drawing|sculpture|ceramics|pottery|printmaking|calligraphy|architecture|architectural|urban design|interior design|landscape architecture|photography|photographic|shutter speed|aperture|iso|darkroom|portrait photography|street photography|fashion design|bauhaus|minimalist design|design systems|design of everyday things|ways of seeing|cinema|filmmaking|film history|cinematography|film director|screenplay|bollywood cinema|hollywood cinema|animation studio|studio ghibli',
    'art|arts|artist|artists|artwork|design|designer|designers|aesthetic|aesthetics|gallery|museum|exhibition|painting|painter|canvas|brush|pigment|palette|sketch|drawing|illustration|print|poster|layout|grid|font|fonts|logo|branding|architect|building|facade|spatial|photograph|photographer|camera|lens|exposure|lighting|studio|craft|visual',
    'color|colour|shape|form|line|texture|light|shadow|style|creative|creativity'
  ],
  ['Music',
    'music|music theory|music history|classical music|jazz|blues|rock music|pop music|hip hop|electronic music|indian classical|hindustani|carnatic|raga|tala|sheet music|musical notation|counterpoint|harmony|chord progression|ear training|sight reading|orchestration|conducting|symphony|concerto|sonata|opera|quartet|choir|choral|guitar|piano|violin|cello|drums|percussion|flute|sitar|tabla|vocals|singing|songwriting|music production|audio engineering|mixing|mastering|synthesizer|ethnomusicology|brain on music',
    'musical|musician|musicians|composer|composers|singer|songwriter|band|orchestra|ensemble|melody|rhythm|tempo|scale|scales|chord|chords|octave|pitch|timbre|tone|acoustic|instrument|instruments|album|albums|concert|recital|rehearsal|improvisation|solo|duet|beat|groove|soundtrack',
    'song|songs|sound|play|playing|note|notes|voice|listen|listening'
  ],
  ['Travel',
    'travel|travelogue|travelogues|travel writing|travel guide|guidebook|lonely planet|rough guide|fodors|frommers|backpacker|backpacking|wanderlust|road trip|itinerary|sightseeing|world travel|solo travel|budget travel|mountaineering|trekking|hiking guide|expedition|voyage|pilgrimage|in patagonia|into the wild|into thin air|on the road|vagabonding|dark star safari|city of djinns|maximum city|around the world in eighty days',
    'traveler|traveller|travelers|travellers|journey|journeys|tour|tourist|tourism|destination|destinations|passport|visa|luggage|hostel|hotel|resort|train journey|railway|flight|airport|island|coastline|peninsula|desert|mountains|valley|villages|bazaar|local cuisine|phrasebook|map|maps|compass|hitchhiking|nomad|abroad|overseas|foreign',
    'trip|trips|road|city|cities|town|country|village|sea|river|border|miles|kilometers|walk|walked'
  ],
  ['Cooking',
    'cooking|cookbook|cookbooks|recipe|recipes|culinary|gastronomy|baking|pastry|sourdough|bread making|fermentation|pickling|roasting|braising|sauteing|simmering|grilling|barbecue|bbq|sous vide|knife skills|food science|salt fat acid heat|joy of cooking|mastering the art of french cooking|food lab|cooking for geeks|indian cooking|french cuisine|italian cuisine|japanese cuisine|thai cuisine|chinese cuisine|vegetarian cooking|vegan recipes|dessert|desserts|cocktail|cocktails|wine pairing|coffee brewing|spices|masala',
    'cook|chef|chefs|kitchen|dish|dishes|meal|meals|ingredient|ingredients|tablespoon|teaspoon|cup|cups|ounce|ounces|grams|preheat|oven|skillet|saucepan|wok|simmer|boil|bake|roast|fry|chop|dice|mince|whisk|knead|marinate|seasoning|sauce|broth|gravy|soup|salad|curry|pasta|noodles|rice|bread|cake|pie|tart|flavor|flavour|taste|savory|umami|sweet|sour|spicy|garlic|onion|ginger|butter|olive oil|herbs|spice',
    'eat|eating|dinner|lunch|breakfast|serve|serving|fresh|hot|warm|pan|pot|bowl'
  ],
  ['Nature',
    'nature|natural history|wildlife|ecology|ecosystem|ecosystems|biodiversity|conservation|climate change|global warming|rewilding|deforestation|endangered species|national park|rainforest|wetlands|coral reef|marine life|oceanography|botany|botanical|horticulture|gardening|houseplants|permaculture|forestry|trees|mycology|fungi|mushrooms|ornithology|birdwatching|birding|entomology|insects|zoology|mammals|reptiles|amphibians|wildflowers|field guide|dog training|puppy training|pet care|cat behavior|aquarium|veterinary|hidden life of trees|silent spring|walden|sand county almanac|braiding sweetgrass|overstory|entangled life',
    'naturalist|ecologist|botanist|zoologist|environment|environmental|habitat|flora|fauna|forest|forests|woods|woodland|jungle|savanna|tundra|meadow|prairie|wilderness|mountain|mountains|glacier|river|watershed|ocean|seas|coast|reef|bird|birds|whale|whales|wolf|wolves|tiger|tigers|elephant|elephants|bees|pollinator|soil|compost|seeds|plant|plants|tree|leaves|roots|seasons|migration|predator|prey|symbiosis',
    'wild|earth|land|water|sky|sun|rain|wind|green|animal|animals|life'
  ],
  ['Sports',
    'sports|sport|cricket|test cricket|ipl|wicket|batsman|bowler|innings|football|soccer|premier league|world cup|fifa|basketball|nba|tennis|wimbledon|grand slam|golf|baseball|mlb|formula 1|f1|motorsport|boxing|mma|martial arts|wrestling|swimming|cycling|tour de france|marathon|ultramarathon|running|track and field|athletics|olympics|olympic games|chess|grandmaster|checkmate|endgame|opening theory|badminton|hockey|rugby|kabaddi|climbing|bouldering|surfing|skiing|sports psychology|sports science|coaching|moneyball|born to run|playing it my way|open an autobiography',
    'athlete|athletes|player|players|coach|coaching|team|teams|league|tournament|championship|match|matches|game|games|season|playoffs|finals|trophy|medal|stadium|arena|pitch|court|field|track|race|racing|sprint|lap|goal|goals|score|scoring|referee|umpire|tactics|formation|training|drills|record|records|champion|champions|captain|roster|draft',
    'win|winning|lose|play|playing|ball|run|fast|team|club|fan|fans'
  ],
  ['Parenting and relationships',
    'parenting|child rearing|child development|toddler|toddlers|newborn|infant|baby|babies|breastfeeding|sleep training|montessori|gentle parenting|positive parenting|whole brain child|cribsheet|expecting better|raising|motherhood|fatherhood|parenthood|pregnancy|childbirth|postpartum|teenagers|adolescent|family dynamics|marriage|married|couples|couples therapy|relationship|relationships|dating|romance advice|love languages|attachment styles|divorce|co parenting|blended family|men are from mars|seven principles for making marriage work|mating in captivity|attached',
    'parent|parents|mom|mother|dad|father|kid|kids|child|children|son|daughter|sibling|siblings|husband|wife|spouse|partner|partners|couple|family|families|intimacy|trust|communication|conflict|boundaries|affection|commitment|nurture|discipline|tantrum|bedtime|schooling|caregiver',
    'love|home|care|together|grow|growing|talk|listen|feelings'
  ],
  ['Education and exams',
    'education|pedagogy|curriculum|classroom|teaching|homeschooling|higher education|university|college admissions|exam prep|test prep|competitive exam|entrance exam|upsc|civil services|ias|ips|prelims|mains|ncert|gmat|gre|sat|act|ielts|toefl|cat exam|gate exam|jee|iit jee|neet|mbbs entrance|clat|ssc|banking exam|ibps|cfa level|ca final|ca inter|usmle|bar exam|practice test|mock test|question bank|solved papers|previous year papers|study guide|study skills|flashcards|spaced repetition|active recall|feynman technique|make it stick|mind for numbers',
    'exam|exams|examination|syllabus|revision|preparation|prep|aspirant|aspirants|coaching|tuition|teacher|teachers|educator|educators|student|students|learner|learners|pupil|school|schools|academy|academic|lecture|lectures|homework|assignment|grade|grades|gpa|scholarship|diploma|degree|certification|quiz|workbook|textbook|handbook',
    'learn|learning|study|studying|class|course|lesson|lessons|chapter|notes|guide|review'
  ],
  ['Language and writing',
    'writing|creative writing|nonfiction writing|copywriting|technical writing|screenwriting|storytelling|fiction writing|novel writing|writing craft|elements of style|on writing well|on writing|bird by bird|save the cat|story substance|grammar|english grammar|punctuation|syntax|usage|style guide|chicago manual|ap style|rhetoric|persuasive writing|essay writing|editing|proofreading|journalism|linguistics|phonetics|phonology|morphology|semantics|pragmatics|etymology|sociolinguistics|psycholinguistics|language learning|foreign language|vocabulary|dictionary|thesaurus|idioms|pronunciation|fluent|fluency|bilingual|multilingual|spanish|french|german|japanese|mandarin|sanskrit|hindi grammar',
    'writer|writers|author|authors|editor|editors|draft|drafts|drafting|revise|revision|manuscript|prose|sentence|sentences|paragraph|paragraphs|clause|verb|noun|adjective|adverb|preposition|tense|voice|tone|clarity|concise|word|words|phrase|phrases|language|languages|tongue|dialect|accent|translation|translator|glossary|lexicon|alphabet|script|speech|speaking|eloquence',
    'write|read|reading|book|page|text|meaning|say|tell|voice'
  ]
];

// Book/Article topic terms: [shelf, topic, weight, phrases]
const TOPIC_LEX = [
  ['Finance', 'Investing', 3, 'value investing|index fund|mutual fund|stock picking|common stock|intrinsic value|margin of safety|portfolio management|asset allocation|dividend yield|equity research|shareholder letter|compound interest|compounding|coffee can investing|sip|systematic investment plan|etf|long term investing|intelligent investor|security analysis|bogle|buffett|munger|lynch|greenblatt|klarman'],
  ['Finance', 'Options and trading', 3, 'options trading|futures trading|black scholes|derivatives pricing|implied volatility|volatility skew|stop loss|candlestick|technical analysis|short selling|straddle|strangle|iron condor|covered call|put option|call option|strike price|expiry|lot size|order book|day trading|swing trading|momentum trading|fando|nifty|sensex|breakout|drawdown|trading|trader|hedging|arbitrage|greeks|delta hedging'],
  ['Finance', 'Valuation', 3, 'valuation|discounted cash flow|dcf|wacc|enterprise value|free cash flow|price to earnings|price to book|peratio|cost of capital|terminal value|multiples|damodaran'],
  ['Finance', 'Accounting', 3, 'accounting|financial accounting|financial statement|balance sheet|income statement|cash flow statement|audited financial|ifrs|gaap|ind as|chartered accountant|icai|auditor|audit|depreciation|amortization|amortisation|accrual|receivables|payables|ledger|pandl|profit and loss|bookkeeping|forensic accounting|taxation|income tax|gst'],
  ['Finance', 'Personal finance', 3, 'personal finance|wealth management|retirement planning|budgeting|credit score|mortgage|savings|emergency fund|financial freedom|financial independence|rich dad|psychology of money|lets talk money|tax saving|insurance'],
  ['Finance', 'Banking', 3, 'banking|investment banking|investment bank|net interest margin|casa|nbfc|npa|gnpa|crar|lending|credit risk|underwriting|commercial bank|central banking|deposit|deposits|loan|securitization'],
  ['Finance', 'Corporate finance', 3, 'corporate finance|capital structure|capital allocation|capital expenditure|capex|working capital|dividend policy|mergers and acquisitions|private equity|ipo|fpo|qip|ebitda|roce|roe'],
  ['Finance', 'Crypto', 3, 'bitcoin|cryptocurrency|cryptocurrencies|crypto|ethereum|defi|blockchain|web3|altcoin|satoshi|stablecoin|tokenomics|digital currency'],

  ['Economics', 'Macroeconomics', 3, 'macroeconomics|macroeconomic|monetary policy|fiscal policy|central bank|reserve bank of india|rbi|federal reserve|repo rate|gdp|gross domestic product|inflation|deflation|stagflation|recession|depression|keynesian|monetarism|phillips curve|quantitative easing|open market operations|aggregate demand|business cycle|fiscal deficit|public debt|sovereign debt'],
  ['Economics', 'Microeconomics', 3, 'microeconomics|microeconomic|supply and demand|price elasticity|marginal utility|diminishing returns|game theory|nash equilibrium|pareto efficiency|market failure|externality|externalities|asymmetric information|moral hazard|adverse selection|monopoly|oligopoly|perfect competition|opportunity cost|scarcity|incentives'],
  ['Economics', 'Development', 3, 'development economics|economic development|poverty|income inequality|gini coefficient|human capital|world bank|redistribution|welfare economics|poor economics|development as freedom|microfinance|emerging markets'],
  ['Economics', 'Behavioral economics', 3, 'behavioral economics|behavioural economics|freakonomics|nudge|prospect theory|loss aversion|irrational|mental accounting|choice architecture|bounded rationality'],
  ['Economics', 'Economic history', 3, 'economic history|wealth of nations|das kapital|capital in the twenty first century|industrial revolution|great depression|gold standard|mercantilism|economic growth'],
  ['Economics', 'Trade and policy', 3, 'international trade|trade theory|comparative advantage|free trade|protectionism|tariff|tariffs|quota|balance of payments|current account deficit|exchange rate|wto|imf|globalization|globalisation|foreign direct investment|fdi|subsidies'],

  ['Business', 'Startups', 3, 'startup|startups|entrepreneurship|entrepreneur|venture capital|seed round|series a|pitch deck|product market fit|lean startup|founder|cofounder|bootstrap|bootstrapping|incubator|accelerator|saas|unit economics|churn rate|zero to one|hard thing about hard things|crossing the chasm'],
  ['Business', 'Management', 3, 'management|manager|managers|managerial|product management|project management|human resources|organizational culture|organisational culture|performance review|delegation|okr|kpi|hiring|recruiting|effective executive|high output management|measure what matters|agile|scrum'],
  ['Business', 'Strategy', 3, 'business strategy|corporate strategy|competitive advantage|business model|porter five forces|swot analysis|market share|disruption|blue ocean|competitive strategy|good to great|innovators dilemma|mckinsey|management consulting'],
  ['Business', 'Marketing', 3, 'marketing|brand strategy|branding|digital marketing|content marketing|social media marketing|public relations|advertising|customer acquisition|sales funnel|conversion rate|growth hacking|go to market|target market|value proposition|positioning|kotler'],
  ['Business', 'Operations', 3, 'operations management|supply chain|inventory|logistics|warehousing|procurement|distribution|theory of constraints|lean manufacturing|six sigma|kanban|the goal|bottleneck|throughput'],
  ['Business', 'Leadership', 3, 'leadership|executive|ceo|teamwork|culture|start with why|servant leadership|board of directors|corporate governance'],
  ['Business', 'Negotiation', 3, 'negotiation|negotiating|never split the difference|getting to yes|deal making|bargaining|batna|persuasion'],

  ['Philosophy', 'Stoicism', 3, 'stoicism|stoic|stoics|meditations|enchiridion|letters from a stoic|ataraxia|eudaimonia|marcus aurelius|seneca|epictetus'],
  ['Philosophy', 'Ethics', 3, 'ethics|ethical|moral philosophy|metaethics|normative ethics|morality|moral|virtue ethics|utilitarianism|deontology|consequentialism|categorical imperative|trolley problem|nicomachean ethics|genealogy of morals|practical reason|justice'],
  ['Philosophy', 'Existentialism', 3, 'existentialism|existentialist|absurdism|absurd|nihilism|authenticity|alienation|nothingness|being and time|being and nothingness|myth of sisyphus|fear and trembling|thus spoke zarathustra|beyond good and evil|will to power'],
  ['Philosophy', 'Eastern', 3, 'nyaya|vaisheshika|samkhya|charvaka|mimamsa|indian philosophy|chinese philosophy|eastern philosophy|confucius|laozi|chuang tzu|zhuangzi|zen philosophy'],
  ['Philosophy', 'Epistemology', 3, 'epistemology|epistemic|justified|rationalism|empiricism|skepticism|scepticism|philosophy of science|pure reason|knowledge|belief|truth|induction|deduction'],
  ['Philosophy', 'Metaphysics', 3, 'metaphysics|ontology|ontological|idealism|materialism|dualism|monism|free will|determinism|compatibilism|philosophy of mind|qualia|consciousness|phenomenology|zen and the art of motorcycle maintenance'],
  ['Philosophy', 'Logic', 3, 'propositional logic|predicate logic|syllogism|fallacy|dialectics|dialectical|analytic philosophy|philosophy of language|tractatus|semiotics'],
  ['Philosophy', 'Political philosophy', 3, 'political philosophy|social contract|state of nature|veil of ignorance|the republic|humanism|postmodernism'],

  ['Psychology', 'Cognitive', 3, 'cognitive psychology|cognitive bias|cognitive dissonance|heuristics|confirmation bias|anchoring bias|availability heuristic|system 1|system 2|working memory|perception|attention|decision making|thinking fast and slow|intuition|mental model'],
  ['Psychology', 'Behavioral', 3, 'behavioral psychology|behavioural psychology|classical conditioning|operant conditioning|pavlovian|reinforcement|punishment|habit loop|predictably irrational|persuasion|influence'],
  ['Psychology', 'Clinical and therapy', 3, 'clinical psychology|psychotherapy|psychotherapist|psychiatry|cognitive behavioral therapy|cbt|emdr|trauma|ptsd|anxiety disorder|major depression|bipolar disorder|schizophrenia|borderline personality|autism spectrum|adhd|ocd|dsm|therapy|therapist|counseling|body keeps the score|mans search for meaning'],
  ['Psychology', 'Psychoanalysis', 3, 'psychoanalysis|psychoanalytic|unconscious|subconscious|archetype|archetypes|collective unconscious|shadow self|ego|superego|id|oedipus complex|repression|projection|interpretation of dreams|individuation|freud|jung'],
  ['Psychology', 'Social', 3, 'social psychology|milgram|stanford prison|conformity|obedience|bystander effect|stereotype|prejudice|social influence|emotional intelligence|introversion|introverts|extroversion|personality traits|big five|righteous mind|attachment theory'],
  ['Psychology', 'Neuroscience', 3, 'neuropsychology|neuroplasticity|neuroscience|dopamine|serotonin|amygdala|prefrontal cortex|hippocampus|brain|synapse|neuron'],

  ['Self-help', 'Habits', 3, 'atomic habits|habit building|habit stacking|habit tracker|habits|habit|tiny habits|power of habit|morning routine|evening routine|daily routine|self discipline|willpower|compound effect'],
  ['Self-help', 'Productivity', 3, 'productivity|productive|time management|deep work|getting things done|pomodoro|procrastination|overcome procrastination|focus|laser focus|essentialism|make time|four hour workweek|7 habits|seven habits|goal setting|prioritize'],
  ['Self-help', 'Communication', 3, 'public speaking|communication skills|how to win friends|influence people|charisma|assertiveness|boundaries|48 laws of power'],
  ['Self-help', 'Mindfulness', 3, 'mindfulness|meditation practice|gratitude journal|journaling|minimalism|digital minimalism|inner peace|power of now|ikigai|calm|stop overthinking|stop worrying|stress management'],
  ['Self-help', 'Career and life', 3, 'personal growth|personal development|self confidence|growth mindset|grit|find your purpose|find your why|think and grow rich|subtle art|cant hurt me|ego is the enemy|obstacle is the way'],

  ['Science', 'Physics', 3, 'physics|quantum mechanics|quantum physics|quantum field|relativity|general relativity|special relativity|spacetime|thermodynamics|entropy|electromagnetism|particle physics|higgs boson|quark|photon|nuclear physics|optics|acoustics|fluid dynamics|gravity|feynman|einstein|rovelli'],
  ['Science', 'Biology', 3, 'biology|molecular biology|cell biology|genetics|genome|genomics|dna|rna|mrna|crispr|chromosome|photosynthesis|cellular respiration|mitochondria|ribosome|stem cell|microbiology|virology|bacteriology|organism|bacteria|virus|enzyme'],
  ['Science', 'Chemistry', 3, 'chemistry|organic chemistry|inorganic chemistry|physical chemistry|biochemistry|periodic table|molecule|molecules|chemical bond|covalent bond|ionic bond|catalyst|polymer|stoichiometry|acid base|oxidation|electrochemistry|reaction'],
  ['Science', 'Astronomy', 3, 'astrophysics|astronomy|cosmology|big bang|black hole|dark matter|dark energy|supernova|nebula|exoplanet|galaxy|galaxies|solar system|telescope|planet|planets|star|stars|universe|cosmos|hawking|sagan'],
  ['Science', 'Earth science', 3, 'geology|plate tectonics|seismology|volcanology|mineralogy|paleontology|fossil|fossils|oceanography|meteorology|atmosphere|lithosphere|glacier|strata'],
  ['Science', 'Evolution', 3, 'evolutionary biology|natural selection|darwinian|evolution|evolve|mutation|adaptation|origin of species|selfish gene|darwin|dawkins'],

  ['Medicine', 'Clinical', 3, 'clinical medicine|clinical trial|internal medicine|emergency medicine|family medicine|surgery|surgical|surgeon|diagnosis|differential diagnosis|prognosis|biopsy|icu|intensive care|harrisons|ward|patient|patients'],
  ['Medicine', 'Anatomy and physiology', 3, 'anatomy|gross anatomy|physiology|grays anatomy|organ|organs|spine|artery|vein|nerve|pathology|pathophysiology'],
  ['Medicine', 'Pharmacology', 3, 'pharmacology|pharmacokinetics|pharmacodynamics|antibiotic|antibiotics|antiviral|analgesic|anesthetic|vaccine|vaccination|dosage|prescription|contraindication|side effects|drug|drugs|medication'],
  ['Medicine', 'Oncology', 3, 'oncology|chemotherapy|radiotherapy|immunotherapy|carcinoma|sarcoma|leukemia|lymphoma|melanoma|metastasis|tumor|tumour|malignant|cancer cell|emperor of all maladies'],
  ['Medicine', 'Cardiology', 3, 'cardiology|myocardial infarction|arrhythmia|atherosclerosis|hypertension|stroke|aneurysm|embolism|thrombosis|ecg|ekg|cholesterol|heart'],
  ['Medicine', 'Public health', 3, 'epidemiology|public health|immunization|screening|prevention|preventive|sanitation|hygiene|infectious|contagious|pandemic|malaria|tuberculosis'],
  ['Medicine', 'Medical stories', 3, 'being mortal|complications|checklist manifesto|do no harm|when breath becomes air|gawande|kalanithi|marsh|verghese'],

  ['Health and fitness', 'Nutrition', 3, 'nutrition|macronutrients|micronutrients|calories|ketogenic|keto diet|intermittent fasting|plant based diet|mediterranean diet|gut health|microbiome|diet|dietary|protein|carbohydrates|vitamins|healthy eating|blood sugar|glucose'],
  ['Health and fitness', 'Exercise and training', 3, 'strength training|weight training|barbell training|resistance training|bodybuilding|calisthenics|powerlifting|crossfit|hypertrophy|workout|workouts|cardio|hiit|vo2 max|gym|barbell|dumbbell|squat|deadlift|bench press|exercise|exercises'],
  ['Health and fitness', 'Sleep', 3, 'sleep hygiene|circadian rhythm|rem sleep|deep sleep|insomnia|sleep deprivation|why we sleep|sleep|sleeping'],
  ['Health and fitness', 'Longevity', 3, 'longevity|healthspan|lifespan|outlive|anti aging|aging|ageing|metabolic health'],
  ['Health and fitness', 'Yoga and mobility', 3, 'yoga practice|yoga|pilates|mobility training|stretching|flexibility|posture|breathwork'],
  ['Health and fitness', 'Mental wellbeing', 3, 'wellness|wellbeing|burnout|stress|cold plunge|sauna|recovery'],

  ['Technology', 'Hardware and chips', 3, 'semiconductor|semiconductors|microprocessor|microchip|chip war|foundry|tsmc|lithography|cpu|gpu|fpga|vlsi|hardware|silicon|transistor|chip|chips|smartphone|3d printing'],
  ['Technology', 'Internet and media', 3, 'internet history|big tech|social media|surveillance capitalism|information empire|dot com|streaming|media empire|silicon valley|tech giant'],
  ['Technology', 'Cybersecurity', 3, 'cybersecurity|infosec|cryptography|encryption|decryption|public key|hash function|firewall|vulnerability|penetration testing|malware|ransomware|zero day|phishing|hackers|hacking|cyberattack|privacy'],
  ['Technology', 'Tech history', 3, 'tech industry|silicon valley|dot com|internet history|innovators'],
  ['Technology', 'Telecom and networks', 3, 'telecommunications|telecom|5g|fiber optic|satellite internet|router|switch|ethernet|wifi|bluetooth|wireless|cellular|broadband'],

  ['Programming and AI', 'AI and ML', 3, 'machine learning|deep learning|neural network|neural networks|transformer|language model|llm|large language model|artificial intelligence|natural language processing|computer vision|reinforcement learning|gradient descent|backpropagation|pytorch|tensorflow|scikit|dataset|training|inference|token|embedding|prompt'],
  ['Programming and AI', 'Systems and databases', 3, 'distributed systems|database|databases|relational database|sql|nosql|postgresql|mysql|mongodb|redis|sqlite|microservices|kubernetes|docker|linux|unix|kernel|operating system|operating systems|file system|concurrency|multithreading|deadlock|sharding|replication|consensus|raft|paxos|compiler|compilers|system design|designing data intensive'],
  ['Programming and AI', 'Languages', 3, 'python|javascript|typescript|rust|golang|java|cplusplus|csharp|functional programming|object oriented|syntax|pointer|garbage collection|c programming language'],
  ['Programming and AI', 'Software engineering', 3, 'software engineering|software architecture|clean code|clean architecture|pragmatic programmer|design patterns|refactoring|unit testing|test driven|devops|ci cd|git|github|codebase|code complete|mythical man month'],
  ['Programming and AI', 'Algorithms', 3, 'algorithm|algorithms|data structure|data structures|big o|time complexity|dynamic programming|coding interview|leetcode|art of computer programming|introduction to algorithms'],
  ['Programming and AI', 'Web and mobile', 3, 'html|css|react|nodejs|frontend|backend|fullstack|rest api|graphql|websocket|http|https|browser|android|ios|mobile'],

  ['Engineering', 'Electrical', 3, 'electrical engineering|electric circuits|analog circuits|power systems|power electronics|signal processing|digital signal processing|embedded systems|firmware|microcontroller|pcb design|circuit|circuits|resistor|capacitor|inductor|amplifier|voltage|kirchhoff'],
  ['Engineering', 'Mechanical', 3, 'mechanical engineering|machine design|kinematics|dynamics of machinery|heat transfer|fluid mechanics|solid mechanics|strength of materials|mechanics of materials|finite element|turbine|compressor|gear|bearing|shaft|piston|hvac|manufacturing|metallurgy'],
  ['Engineering', 'Civil', 3, 'civil engineering|structural engineering|structural analysis|reinforced concrete|steel structures|geotechnical|soil mechanics|surveying|hydraulics|hydrology|transportation engineering|bridge|dam|tunnel|concrete|beam|truss'],
  ['Engineering', 'Aerospace', 3, 'aerospace engineering|aerodynamics|propulsion|orbital mechanics|flight dynamics|aircraft|rocket'],
  ['Engineering', 'Chemical', 3, 'chemical engineering|process engineering|reaction engineering|mass transfer|unit operations'],
  ['Engineering', 'Control and robotics', 3, 'control systems|control theory|robotics|mechatronics|plc|scada|automation engineering|pid controller|feedback loop|sensor|actuator'],

  ['Maths', 'Calculus and analysis', 3, 'calculus|multivariable calculus|vector calculus|stochastic calculus|real analysis|complex analysis|functional analysis|numerical analysis|harmonic analysis|differential equation|differential equations|integral|integrals|integration|differentiation|derivative|derivatives|fourier transform|laplace transform|taylor series|convergence|limits|continuous'],
  ['Maths', 'Algebra', 3, 'algebra|linear algebra|abstract algebra|boolean algebra|vector space|eigenvalue|eigenvalues|eigenvector|eigenvectors|matrix|matrices|determinant|tensor|group theory|ring theory|field theory|galois theory|homomorphism|isomorphism|polynomial|polynomials'],
  ['Maths', 'Probability and statistics', 3, 'probability theory|probability|statistics|statistical|bayesian|bayes theorem|markov chain|monte carlo|central limit theorem|law of large numbers|random variable|probability distribution|normal distribution|poisson|binomial|gaussian|regression|hypothesis testing|p value|confidence interval|variance|standard deviation|covariance|correlation|anova'],
  ['Maths', 'Geometry and topology', 3, 'geometry|euclidean|non euclidean|analytic geometry|differential geometry|algebraic geometry|projective geometry|topology|algebraic topology|differential topology|manifold|trigonometry|triangle|polygon|circle|sphere|angle'],
  ['Maths', 'Number theory', 3, 'number theory|prime number|prime numbers|riemann hypothesis|fermat|diophantine|modular arithmetic|combinatorics|graph theory|integer|integers'],
  ['Maths', 'Logic and foundations', 3, 'mathematical logic|set theory|category theory|godel|incompleteness|axiom|axioms|cardinality|ordinal|cardinal|functor'],

  ['History', 'Indian history', 3, 'indian history|partition of india|independence movement|indian independence|freedom struggle|quit india|swadeshi|sepoy mutiny|1857|british raj|east india company|mughal|mughals|maurya|mauryan|ashoka|gupta empire|chola|maratha|marathas|vijayanagara|delhi sultanate|indus valley|harappan|mohenjo daro|vedic period|discovery of india|india after gandhi'],
  ['History', 'Ancient', 3, 'ancient history|antiquity|ancient|roman empire|roman republic|ancient greece|mesopotamia|sumerian|babylonian|ancient egypt|pharaoh|han dynasty|peloponnesian|punic wars|bronze age|iron age|classical|decline and fall'],
  ['History', 'Medieval', 3, 'medieval|middle ages|feudalism|crusades|byzantine|ottoman|sultanate|caliphate|magna carta|black death|plague|ming dynasty|tang dynasty|renaissance'],
  ['History', 'Modern', 3, 'modern history|industrial revolution|french revolution|american revolution|russian revolution|cold war|decolonization|victorian|enlightenment|reformation|postwar|interwar|rise and fall of the third reich'],
  ['History', 'World history', 3, 'world history|sapiens|guns germs and steel|silk road|silk roads|civilization|civilizations|age of exploration|prehistory|humanity'],
  ['History', 'Military', 3, 'military history|world war|first world war|second world war|napoleonic|warfare|battle|battles|siege|art of war|conquest|invasion|army|soldiers'],

  ['Biography', 'Memoir', 2, 'memoir|memoirs|autobiography|autobiographical|personal memoir|diaries|diary|reminiscences|recollections|born a crime|glass castle|growing up|my story|my life'],
  ['Biography', 'Founders and leaders', 3, 'steve jobs|elon musk|shoe dog|jeff bezos|henry ford|rockefeller|titan|founder|ceo|business leader'],
  ['Biography', 'Scientists and thinkers', 3, 'einstein|leonardo da vinci|benjamin franklin|feynman|darwin|turing|marie curie|oppenheimer|ramanujan|wings of fire'],
  ['Biography', 'Artists and writers', 3, 'van gogh|picasso|mozart|beethoven|frida kahlo|dickens|tolstoy|orwell|tagore'],
  ['Biography', 'Political', 3, 'long walk to freedom|nelson mandela|gandhi|my experiments with truth|becoming|obama|lincoln|churchill|napoleon|nehru|ambedkar|kissinger'],

  ['Politics', 'Indian polity', 3, 'indian polity|lok sabha|rajya sabha|panchayati raj|article 370|uniform civil code|reservation policy|parliament|laxmikanth'],
  ['Politics', 'Geopolitics', 3, 'geopolitics|geopolitical|foreign policy|international relations|diplomacy|diplomatic|united nations|security council|nato|european union|g20|brics|saarc|sanctions|soft power|realpolitik|nuclear deterrence|clash of civilizations|world order'],
  ['Politics', 'Political theory', 3, 'political theory|political science|democracy|authoritarianism|totalitarianism|fascism|communism|marxism|liberalism|conservatism|libertarianism|nationalism|populism|secularism|ideology|the prince|leviathan|arthashastra|end of history'],
  ['Politics', 'Public policy', 3, 'public policy|public administration|governance|bureaucracy|welfare state|reform|municipal'],
  ['Politics', 'Elections and democracy', 3, 'election|elections|electoral|suffrage|ballot|constituency|coalition|party system|voter|voters|voting|campaign|referendum'],

  ['Law', 'Constitutional law', 3, 'constitutional law|constitution|constitutional|constitution of india|fundamental rights|judicial review|supreme court|bill of rights|writ|habeas corpus|mandamus|basic structure'],
  ['Law', 'Criminal law', 3, 'criminal law|indian penal code|ipc|bharatiya nyaya sanhita|crpc|prosecution|prosecutor|defendant|verdict|acquittal|conviction|bail|indictment|felony|misdemeanor|offence|imprisonment|parole'],
  ['Law', 'Corporate and tax law', 3, 'corporate law|contract law|companies act|contract act|insolvency and bankruptcy|ibc|tax law|patent law|copyright law|intellectual property|arbitration|compliance|regulatory'],
  ['Law', 'Jurisprudence', 3, 'jurisprudence|concept of law|legal theory|rule of law|common law|civil law|natural justice|precedent|case law'],
  ['Law', 'International law', 3, 'international law|human rights|treaty|tribunal|extradition'],

  ['Religion', 'Spirituality', 3, 'spirituality|spiritual|spiritual practice|mysticism|mystic|meditation|contemplation|enlightenment|sadhana|ashram|guru|autobiography of a yogi|devotion'],
  ['Religion', 'Mythology', 3, 'mythology|myth|myths|mythic|greek myths|norse mythology|hindu mythology|mythos|olympians|pantheon|zeus|odin|thor|ramayana|mahabharata|purana|puranas'],
  ['Religion', 'Hinduism', 3, 'hinduism|hindu|sanatana dharma|vedanta|advaita|bhagavad gita|upanishads|upanishad|vedas|veda|rigveda|vaishnavism|shaivism|shaktism|dharma|karma|moksha|bhakti|jnana|brahman|atman|shankara|vivekananda|ramakrishna|yoga sutra'],
  ['Religion', 'Buddhism', 3, 'buddhism|buddhist|theravada|mahayana|vajrayana|zen|bodhisattva|sangha|four noble truths|eightfold path|dhammapada|tripitaka|sutra|sutras|nirvana|buddha|dalai lama|thich nhat hanh'],
  ['Religion', 'Christianity', 3, 'christianity|christian|catholic|protestant|orthodox|bible|biblical|old testament|new testament|gospel|gospels|genesis|psalms|crucifixion|holy spirit|trinity|church|cathedral|sermon|mere christianity|augustine|aquinas'],
  ['Religion', 'Islam', 3, 'islam|islamic|muslim|quran|koran|hadith|sunnah|sharia|fiqh|tafsir|sufism|sufi|tawhid|ummah|ramadan|hajj|mosque|masjid|imam|rumi'],
  ['Religion', 'Comparative', 3, 'theology|theological|interfaith|ecumenical|atheism|agnosticism|theism|monotheism|polytheism|scriptures|world religions'],

  ['Fiction', 'Sci-fi', 3, 'science fiction|scifi|dystopian|cyberpunk|space opera|spaceship|starship|alien|aliens|android|cyborg|interstellar|dune|foundation|brave new world|fahrenheit 451|nineteen eighty four|martian|three body problem|neuromancer|enders game'],
  ['Fiction', 'Fantasy', 3, 'fantasy|fantasy novel|epic fantasy|urban fantasy|wizard|sorcerer|dragon|elf|elves|dwarf|dwarves|goblin|quest|prophecy|lord of the rings|the hobbit|mistborn|stormlight|wheel of time|game of thrones|song of ice and fire|earthsea'],
  ['Fiction', 'Mystery and thriller', 3, 'mystery|mystery novel|crime novel|detective novel|thriller|detective|murderer|suspect|alibi|sherlock holmes|murder on the orient express|agatha christie|gone girl|da vinci code|silent patient|whodunit'],
  ['Fiction', 'Classics', 3, 'crime and punishment|brothers karamazov|war and peace|anna karenina|pride and prejudice|great gatsby|to kill a mockingbird|catcher in the rye|frankenstein|dracula|don quixote|moby dick|wuthering heights|jane eyre|les miserables|count of monte cristo|picture of dorian gray|metamorphosis|the trial|animal farm|godan|gaban|classic novel'],
  ['Fiction', 'Historical', 3, 'historical fiction|wolf hall|all the light we cannot see|pillars of the earth|train to pakistan|book thief|pachinko|shogun'],
  ['Fiction', 'Literary', 3, 'literary fiction|magical realism|bildungsroman|one hundred years of solitude|norwegian wood|kafka on the shore|midnights children|god of small things|suitable boy|remains of the day|beloved|mrs dalloway|ulysses'],
  ['Fiction', 'Romance', 3, 'romance|romance novel|love story|romcom|bridgerton|me before you|notebook'],
  ['Fiction', 'Short stories', 3, 'short stories|collected stories|complete stories|novella|malgudi days|dubliners|ficciones'],

  ['Poetry', 'Classic poetry', 3, 'sonnets|paradise lost|divine comedy|iliad|odyssey|the waste land|rubaiyat|ode|elegy|iambic pentameter'],
  ['Poetry', 'Modern poetry', 3, 'free verse|spoken word|modern poetry|contemporary poetry'],
  ['Poetry', 'Indian poetry', 3, 'gitanjali|ghazal|ghazals|kabir|mirza ghalib|tagore|faiz|gulzar'],
  ['Poetry', 'Anthologies', 2, 'anthology|collected poems|selected poems|complete poems|book of poems'],

  ['Comics', 'Manga', 3, 'manga|manhwa|manhua|shonen|seinen|shojo|isekai|tankobon|anime|naruto|one piece manga|berserk|death note|attack on titan|akira|pokemon|pikachu|pokedex|dragon ball|demon slayer|jujutsu kaisen|bleach manga|doraemon|shinchan|digimon'],
  ['Comics', 'Graphic novels', 3, 'graphic novel|graphic novels|persepolis|sandman|fun home|blankets|tintin|asterix|calvin and hobbes|amar chitra katha|tinkle|chacha chaudhary|archie|peanuts|garfield'],
  ['Comics', 'Superheroes', 3, 'superhero|superheroes|marvel comics|dc comics|batman|spider man|spiderman|x men|avengers|superman|justice league|iron man|wolverine|deadpool'],

  ['Children', 'Picture books', 3, 'picture book|picture books|board book|bedtime story|bedtime stories|goodnight moon|very hungry caterpillar|where the wild things are|cat in the hat|dr seuss|coloring book|colouring book|activity book|nursery rhyme|peppa pig|paw patrol'],
  ['Children', 'Middle grade', 3, 'middle grade|chapter book|matilda|charlie and the chocolate factory|diary of a wimpy kid|percy jackson|harry potter|narnia|anne of green gables|secret garden|wind in the willows|treasure island|jungle book|goosebumps|geronimo stilton|famous five|secret seven|enid blyton|roald dahl|sudha murty|kids book|books for kids'],
  ['Children', 'Young adult', 3, 'young adult|hunger games|divergent|fault in our stars|maze runner|twilight|perks of being a wallflower'],
  ['Children', 'Fairy tales', 3, 'fairy tale|fairy tales|folktale|folktales|fable|fables|panchatantra|jataka tales|akbar birbal|tenali rama|aesops fables|grimms|andersen|alice in wonderland|alices adventures in wonderland|peter pan|winnie the pooh'],

  ['Games and hobbies', 'Video games', 3, 'video game|video games|gaming|game guide|game strategy guide|game walkthrough|minecraft|roblox|zelda|super mario|nintendo|playstation|xbox|esports'],
  ['Games and hobbies', 'Board games and puzzles', 3, 'dungeons and dragons|tabletop rpg|warhammer|board game|board games|card game|poker strategy|texas holdem|contract bridge|sudoku|crossword|puzzle book|riddle book|brain teaser book'],
  ['Games and hobbies', 'Hobbies and trivia', 3, 'origami|knitting|crochet|woodworking|diy projects|magic tricks|lego|trivia book|quiz book|guinness world records|fun facts|collectibles'],

  ['Art and design', 'Design and UX', 3, 'graphic design|industrial design|product design|user experience|ux design|ui design|interaction design|typography|typeface|design systems|dont make me think|bauhaus|logo|layout'],
  ['Art and design', 'Architecture', 3, 'architecture|architectural|architect|urban design|interior design|landscape architecture|building|facade|spatial'],
  ['Art and design', 'Art history', 3, 'art history|fine art|modern art|contemporary art|impressionism|surrealism|cubism|baroque|renaissance art|story of art|museum|gallery'],
  ['Art and design', 'Photography', 3, 'photography|photographic|photographer|shutter speed|aperture|darkroom|portrait photography|street photography|camera|lens|exposure'],
  ['Art and design', 'Drawing and painting', 3, 'oil painting|watercolor|watercolour|acrylic painting|sketching|figure drawing|drawing|painting|canvas|brush|pigment|palette|calligraphy|sculpture|pottery'],

  ['Music', 'Music theory', 3, 'music theory|musical notation|counterpoint|harmony|chord progression|ear training|sight reading|orchestration|scales|chords'],
  ['Music', 'History and biography', 3, 'music history|ethnomusicology|jazz|blues|rock music|hip hop|album|composer|composers'],
  ['Music', 'Instruments', 3, 'guitar|piano|violin|cello|drums|percussion|flute|sitar|tabla|synthesizer|sheet music|instrument|instruments'],
  ['Music', 'Classical', 3, 'classical music|indian classical|hindustani|carnatic|raga|tala|symphony|concerto|sonata|opera|quartet|orchestra|conducting'],

  ['Travel', 'Travelogues', 3, 'travelogue|travelogues|travel writing|dark star safari|city of djinns|on the road|vagabonding|wanderlust|journey'],
  ['Travel', 'Guides', 3, 'travel guide|guidebook|lonely planet|rough guide|fodors|frommers|itinerary|sightseeing|phrasebook|budget travel|solo travel|backpacking'],
  ['Travel', 'Adventure', 3, 'mountaineering|trekking|hiking guide|expedition|voyage|into the wild|into thin air|around the world'],

  ['Cooking', 'Recipes', 3, 'recipe|recipes|cookbook|cookbooks|joy of cooking|meal|meals|dish|dishes|vegetarian cooking|vegan recipes|dinner|breakfast'],
  ['Cooking', 'Baking', 3, 'baking|pastry|sourdough|bread making|cake|pie|tart|dessert|desserts|knead|oven'],
  ['Cooking', 'Food science', 3, 'food science|food lab|cooking for geeks|fermentation|sous vide|maillard|emulsion'],
  ['Cooking', 'Regional cuisine', 3, 'indian cooking|french cuisine|italian cuisine|japanese cuisine|thai cuisine|chinese cuisine|curry|pasta|masala|spices'],

  ['Nature', 'Wildlife', 3, 'wildlife|zoology|ornithology|birdwatching|birding|entomology|mammals|reptiles|bird|birds|whale|whales|wolf|wolves|tiger|tigers|elephant|elephants|insects|bees|endangered species|field guide'],
  ['Nature', 'Ecology and climate', 3, 'ecology|ecosystem|ecosystems|biodiversity|conservation|climate change|global warming|rewilding|deforestation|silent spring|environment|environmental|habitat'],
  ['Nature', 'Botany and gardening', 3, 'botany|botanical|horticulture|gardening|permaculture|forestry|trees|mycology|fungi|mushrooms|wildflowers|braiding sweetgrass|entangled life|soil|seeds|plants'],
  ['Nature', 'Oceans and mountains', 3, 'marine life|coral reef|wetlands|rainforest|ocean|seas|mountains|glacier|watershed|national park|wilderness'],

  ['Sports', 'Cricket', 3, 'cricket|test cricket|ipl|wicket|batsman|bowler|innings|playing it my way'],
  ['Sports', 'Football', 3, 'football|soccer|premier league|world cup|fifa|striker|goalkeeper'],
  ['Sports', 'Running and endurance', 3, 'marathon|ultramarathon|running|track and field|cycling|tour de france|swimming|born to run|endurance'],
  ['Sports', 'Chess', 3, 'chess|grandmaster|checkmate|endgame|opening theory|gambit|elo'],
  ['Sports', 'Sports biography', 3, 'playing it my way|moneyball|athlete|champion|olympics'],

  ['Parenting and relationships', 'Parenting', 3, 'parenting|child rearing|child development|toddler|toddlers|newborn|infant|baby|babies|breastfeeding|sleep training|montessori|gentle parenting|positive parenting|cribsheet|expecting better|motherhood|fatherhood|parenthood|pregnancy|childbirth|teenagers|tantrum'],
  ['Parenting and relationships', 'Marriage and couples', 3, 'marriage|married|couples|couples therapy|dating|love languages|attachment styles|divorce|men are from mars|making marriage work|mating in captivity|husband|wife|spouse|partner|intimacy'],
  ['Parenting and relationships', 'Family', 3, 'family dynamics|co parenting|blended family|sibling|siblings|family|families'],

  ['Education and exams', 'UPSC and civil services', 3, 'upsc|civil services|ias|ips|prelims|mains|ncert|csat'],
  ['Education and exams', 'Finance exams', 3, 'cfa level|ca final|ca inter|frm|icai'],
  ['Education and exams', 'Engineering and medical', 3, 'jee|iit jee|neet|gate exam|mbbs entrance|usmle|gmat|gre|sat|act|cat exam|ielts|toefl|clat'],
  ['Education and exams', 'Study skills', 3, 'study guide|study skills|flashcards|spaced repetition|active recall|feynman technique|make it stick|mind for numbers|practice test|mock test|question bank|solved papers'],
  ['Education and exams', 'Pedagogy', 3, 'pedagogy|curriculum|classroom|teaching|homeschooling|higher education|educator|educators'],

  ['Language and writing', 'Writing craft', 3, 'creative writing|nonfiction writing|copywriting|technical writing|screenwriting|storytelling|fiction writing|novel writing|writing craft|bird by bird|save the cat|essay writing|journalism'],
  ['Language and writing', 'Grammar and style', 3, 'grammar|english grammar|punctuation|syntax|usage|style guide|chicago manual|ap style|rhetoric|editing|proofreading|prose'],
  ['Language and writing', 'Linguistics', 3, 'linguistics|phonetics|phonology|morphology|semantics|pragmatics|etymology|sociolinguistics|psycholinguistics'],
  ['Language and writing', 'Language learning', 3, 'language learning|foreign language|vocabulary|dictionary|thesaurus|idioms|pronunciation|fluency|bilingual|spanish|french|german|japanese|mandarin|sanskrit']
];

// Well-known authors & canonical titles: [shelf, topic, phrases]
const AUTHORS = [
  ['Finance', 'Investing', 'benjamin graham|warren buffett|buffett|peter lynch|howard marks|ray dalio|charlie munger|munger|burton malkiel|joel greenblatt|seth klarman|philip fisher|jack bogle|john bogle|monish pabrai|parag parikh|saurabh mukherjea|intelligent investor|security analysis|common stocks and uncommon profits|one up on wall street|random walk down wall street|coffee can investing'],
  ['Finance', 'Options and trading', 'sheldon natenberg|natenberg|nassim taleb|nassim nicholas taleb|taleb|john hull|john c hull|euan sinclair|lawrence mcmillan|edwin lefevre|jack schwager|market wizards|reminiscences of a stock operator|option volatility and pricing|options futures and other derivatives|fooled by randomness|black swan|antifragile'],
  ['Finance', 'Valuation', 'aswath damodaran|damodaran|little book of valuation|investment valuation'],
  ['Finance', 'Personal finance', 'morgan housel|robert kiyosaki|monika halan|psychology of money|rich dad poor dad|lets talk money|millionaire next door'],

  ['Economics', 'Economic history', 'adam smith|karl marx|thomas piketty|piketty|joseph schumpeter|schumpeter|wealth of nations|das kapital|capital in the twenty first century'],
  ['Economics', 'Macroeconomics', 'john maynard keynes|keynes|milton friedman|friedman|friedrich hayek|hayek|raghuram rajan|joseph stiglitz|stiglitz|paul krugman|krugman|gregory mankiw|mankiw|general theory of employment|road to serfdom|fault lines'],
  ['Economics', 'Development', 'amartya sen|abhijit banerjee|esther duflo|daron acemoglu|acemoglu|james robinson|ha joon chang|kaushik basu|arvind subramanian|jean dreze|poor economics|why nations fail|development as freedom'],
  ['Economics', 'Behavioral economics', 'steven levitt|stephen dubner|freakonomics|superfreakonomics|richard thaler|misbehaving'],
  ['Economics', 'Microeconomics', 'david ricardo|alfred marshall|irving fisher|thinking strategically'],

  ['Business', 'Startups', 'peter thiel|eric ries|ben horowitz|geoffrey moore|zero to one|lean startup|hard thing about hard things|crossing the chasm'],
  ['Business', 'Management', 'peter drucker|drucker|andy grove|john doerr|patrick lencioni|marty cagan|effective executive|high output management|measure what matters|inspired'],
  ['Business', 'Strategy', 'michael porter|clayton christensen|christensen|jim collins|good to great|built to last|innovators dilemma|blue ocean strategy|competitive strategy'],
  ['Business', 'Marketing', 'philip kotler|kotler|seth godin|al ries|jack trout|marketing management'],
  ['Business', 'Operations', 'eliyahu goldratt|goldratt|the goal a process of ongoing improvement|the goal'],
  ['Business', 'Negotiation', 'chris voss|never split the difference'],
  ['Business', 'Leadership', 'simon sinek|start with why'],

  ['Philosophy', 'Stoicism', 'marcus aurelius|seneca|epictetus|meditations|enchiridion|letters from a stoic'],
  ['Philosophy', 'Ethics', 'aristotle|immanuel kant|kant|peter singer|michael sandel|martha nussbaum|nicomachean ethics|critique of pure reason|genealogy of morals'],
  ['Philosophy', 'Existentialism', 'friedrich nietzsche|nietzsche|albert camus|camus|jean paul sartre|sartre|simone de beauvoir|beauvoir|soren kierkegaard|kierkegaard|martin heidegger|heidegger|thus spoke zarathustra|beyond good and evil|myth of sisyphus|being and time|being and nothingness|fear and trembling'],
  ['Philosophy', 'Metaphysics', 'arthur schopenhauer|schopenhauer|baruch spinoza|spinoza|rene descartes|descartes|robert pirsig|pirsig|zen and the art of motorcycle maintenance|georg hegel|hegel'],
  ['Philosophy', 'Epistemology', 'david hume|john locke|karl popper|thomas kuhn|bertrand russell|history of western philosophy|sophies world'],
  ['Philosophy', 'Logic', 'ludwig wittgenstein|wittgenstein|tractatus logico'],
  ['Philosophy', 'Political philosophy', 'plato|socrates|michel foucault|foucault|jacques derrida|derrida|gilles deleuze|deleuze|slavoj zizek|zizek'],

  ['Psychology', 'Cognitive', 'daniel kahneman|kahneman|amos tversky|tversky|thinking fast and slow'],
  ['Psychology', 'Behavioral', 'robert cialdini|cialdini|dan ariely|ariely|b f skinner|ivan pavlov|influence the psychology of persuasion|predictably irrational'],
  ['Psychology', 'Psychoanalysis', 'sigmund freud|freud|carl jung|c g jung|interpretation of dreams'],
  ['Psychology', 'Clinical and therapy', 'viktor frankl|frankl|bessel van der kolk|gabor mate|irvin yalom|mans search for meaning|body keeps the score|games people play'],
  ['Psychology', 'Social', 'jonathan haidt|haidt|daniel goleman|goleman|martin seligman|seligman|jean piaget|piaget|righteous mind'],
  ['Psychology', 'Neuroscience', 'oliver sacks|man who mistook his wife'],

  ['Self-help', 'Habits', 'james clear|charles duhigg|duhigg|bj fogg|atomic habits|power of habit|tiny habits'],
  ['Self-help', 'Productivity', 'stephen covey|covey|cal newport|tim ferriss|ferriss|greg mckeown|nir eyal|deep work|7 habits of highly effective|four hour workweek|essentialism'],
  ['Self-help', 'Communication', 'dale carnegie|carnegie|robert greene|how to win friends and influence people|48 laws of power'],
  ['Self-help', 'Mindfulness', 'eckhart tolle|tolle|ryan holiday|jay shetty|power of now|daily stoic|obstacle is the way|ego is the enemy'],
  ['Self-help', 'Career and life', 'mark manson|robin sharma|napoleon hill|tony robbins|carol dweck|dweck|david goggins|goggins|brene brown|mel robbins|ankur warikoo|subtle art of not giving|think and grow rich|cant hurt me|monk who sold his ferrari|do epic shit'],

  ['Science', 'Physics', 'richard feynman|feynman|albert einstein|einstein|brian greene|sean carroll|carlo rovelli|rovelli|michio kaku|kip thorne|roger penrose|penrose|james gleick|elegant universe|surely youre joking mr feynman|seven brief lessons on physics|six easy pieces'],
  ['Science', 'Astronomy', 'stephen hawking|hawking|carl sagan|sagan|neil degrasse tyson|janna levin|brief history of time|cosmos|astrophysics for people in a hurry'],
  ['Science', 'Evolution', 'charles darwin|darwin|richard dawkins|dawkins|origin of species|selfish gene'],
  ['Science', 'Biology', 'ed yong|nick lane|james watson|double helix|short history of nearly everything|bill bryson'],

  ['Medicine', 'Medical stories', 'atul gawande|gawande|paul kalanithi|kalanithi|henry marsh|abraham verghese|being mortal|checklist manifesto|complications|when breath becomes air|do no harm'],
  ['Medicine', 'Oncology', 'siddhartha mukherjee|emperor of all maladies|gene an intimate history'],
  ['Medicine', 'Clinical', 'harrisons principles of internal medicine|grays anatomy|robbins basic pathology'],

  ['Health and fitness', 'Longevity', 'peter attia|attia|outlive'],
  ['Health and fitness', 'Sleep', 'matthew walker|why we sleep'],

  ['Technology', 'Cybersecurity', 'bruce schneier|schneier|kevin mitnick'],

  ['Programming and AI', 'Systems and databases', 'martin kleppmann|kleppmann|andrew tanenbaum|tanenbaum|designing data intensive applications|operating system concepts'],
  ['Programming and AI', 'Software engineering', 'robert c martin|martin fowler|kent beck|eric evans|fred brooks|clean code|clean architecture|pragmatic programmer|gang of four|code complete|mythical man month'],
  ['Programming and AI', 'Algorithms', 'donald knuth|knuth|thomas cormen|art of computer programming|introduction to algorithms|structure and interpretation of computer programs'],
  ['Programming and AI', 'Languages', 'brian kernighan|dennis ritchie|bjarne stroustrup|guido van rossum|c programming language'],
  ['Programming and AI', 'AI and ML', 'ian goodfellow|andrej karpathy|francois chollet|aurelien geron'],

  ['Maths', 'Calculus and analysis', 'walter rudin|rudin|michael spivak|spivak|terence tao|steven strogatz|strogatz|principles of mathematical analysis|infinite powers'],
  ['Maths', 'Algebra', 'gilbert strang|sheldon axler|axler|serge lang|michael artin|joseph gallian|linear algebra done right'],
  ['Maths', 'Geometry and topology', 'euclid|james munkres|munkres|elements of euclid'],
  ['Maths', 'Number theory', 'carl friedrich gauss|gauss|leonhard euler|euler|srinivasa ramanujan|ramanujan|g h hardy|paul erdos|erdos|mathematicians apology'],
  ['Maths', 'Probability and statistics', 'jordan ellenberg|how not to be wrong'],
  ['Maths', 'Logic and foundations', 'douglas hofstadter|godel escher bach|edward frenkel'],

  ['History', 'World history', 'yuval noah harari|harari|jared diamond|peter frankopan|frankopan|will durant|durant|eric hobsbawm|hobsbawm|niall ferguson|sapiens|guns germs and steel|silk roads'],
  ['History', 'Indian history', 'william dalrymple|dalrymple|ramachandra guha|guha|romila thapar|thapar|irfan habib|bipan chandra|satish chandra|sanjeev sanyal|manu s pillai|shashi tharoor|jawaharlal nehru|nehru|discovery of india|india after gandhi|anarchy the relentless rise|freedom at midnight'],
  ['History', 'Ancient', 'mary beard|tom holland|herodotus|thucydides|edward gibbon|gibbon|decline and fall of the roman empire'],
  ['History', 'Military', 'sun tzu|art of war|antony beevor|barbara tuchman|william shirer|rise and fall of the third reich'],
  ['History', 'Modern', 'simon schama'],

  ['Biography', 'Founders and leaders', 'walter isaacson|phil knight|shoe dog|ashlee vance'],
  ['Biography', 'Memoir', 'trevor noah|anne frank|maya angelou|jeannette walls'],

  ['Politics', 'Indian polity', 'm laxmikanth|laxmikanth|granville austin|indian polity'],
  ['Politics', 'Geopolitics', 'henry kissinger|kissinger|samuel huntington|francis fukuyama|fukuyama|john mearsheimer|mearsheimer|graham allison|clash of civilizations|end of history|pax indica'],
  ['Politics', 'Political theory', 'kautilya|chanakya|niccolo machiavelli|machiavelli|montesquieu|thomas hobbes|hobbes|jean jacques rousseau|rousseau|john rawls|rawls|robert nozick|hannah arendt|arendt|alexis de tocqueville|tocqueville|edmund burke|john stuart mill|the prince|leviathan|theory of justice|b r ambedkar|ambedkar|annihilation of caste'],

  ['Law', 'Constitutional law', 'd d basu|fali nariman|nani palkhivala|introduction to the constitution of india'],
  ['Law', 'Jurisprudence', 'ronald dworkin|h l a hart'],

  ['Religion', 'Hinduism', 'adi shankara|shankara|shankaracharya|swami vivekananda|vivekananda|ramakrishna|sri aurobindo|aurobindo|ramana maharshi|patanjali|tulsidas|valmiki|vyasa|gospel of sri ramakrishna|complete works of swami vivekananda|bhagavad gita as it is'],
  ['Religion', 'Spirituality', 'paramahansa yogananda|yogananda|autobiography of a yogi'],
  ['Religion', 'Buddhism', 'gautama buddha|buddha|dalai lama|thich nhat hanh'],
  ['Religion', 'Islam', 'jalaluddin rumi|rumi'],
  ['Religion', 'Christianity', 'saint augustine|thomas aquinas|aquinas|martin luther|c s lewis|mere christianity|confessions of saint augustine'],
  ['Religion', 'Comparative', 'karen armstrong|mircea eliade'],
  ['Religion', 'Mythology', 'devdutt pattanaik|joseph campbell|edith hamilton'],

  ['Fiction', 'Classics', 'fyodor dostoevsky|dostoevsky|leo tolstoy|tolstoy|george orwell|orwell|munshi premchand|premchand|william shakespeare|shakespeare|jane austen|austen|charles dickens|dickens|franz kafka|kafka|ernest hemingway|hemingway|f scott fitzgerald|fitzgerald|virginia woolf|james joyce|anton chekhov|chekhov|victor hugo|alexandre dumas|herman melville|mark twain|mary shelley|bram stoker|miguel de cervantes|cervantes|crime and punishment|brothers karamazov|war and peace|anna karenina|nineteen eighty four|animal farm|godan|gaban|pride and prejudice|great gatsby|to kill a mockingbird|catcher in the rye|frankenstein|dracula|don quixote|metamorphosis|the trial|moby dick|wuthering heights|jane eyre|les miserables|count of monte cristo|picture of dorian gray'],
  ['Fiction', 'Fantasy', 'j r r tolkien|tolkien|ursula k le guin|ursula le guin|neil gaiman|brandon sanderson|george r r martin|lord of the rings|the hobbit'],
  ['Fiction', 'Sci-fi', 'frank herbert|isaac asimov|asimov|arthur c clarke|philip k dick|liu cixin|dune|brave new world|fahrenheit 451|slaughterhouse five'],
  ['Fiction', 'Mystery and thriller', 'agatha christie|arthur conan doyle|stephen king|sherlock holmes|murder on the orient express'],
  ['Fiction', 'Literary', 'gabriel garcia marquez|marquez|haruki murakami|murakami|salman rushdie|rushdie|arundhati roy|vikram seth|jhumpa lahiri|amitav ghosh|jorge luis borges|borges|italo calvino|calvino|milan kundera|kundera|kazuo ishiguro|ishiguro|toni morrison|paulo coelho|one hundred years of solitude|the alchemist|norwegian wood|kafka on the shore|midnights children|god of small things|suitable boy'],
  ['Fiction', 'Short stories', 'r k narayan|ruskin bond|malgudi days'],
  ['Fiction', 'Historical', 'khushwant singh|train to pakistan'],
  ['Fiction', 'Romance', 'chetan bhagat'],

  ['Poetry', 'Indian poetry', 'rabindranath tagore|tagore|gitanjali|mirza ghalib|kabir'],
  ['Poetry', 'Classic poetry', 'emily dickinson|robert frost|w b yeats|t s eliot|john keats|pablo neruda|mary oliver|homer'],

  ['Children', 'Fairy tales', 'lewis carroll|alice in wonderland|alices adventures in wonderland|hans christian andersen|brothers grimm'],
  ['Children', 'Middle grade', 'roald dahl|j k rowling|enid blyton|rick riordan|rudyard kipling'],

  ['Cooking', 'Food science', 'jeff potter|cooking for geeks|kenji lopez alt|harold mcgee'],
  ['Cooking', 'Recipes', 'julia child'],
  ['Cooking', 'Regional cuisine', 'madhur jaffrey|tarla dalal'],

  ['Nature', 'Ecology and climate', 'rachel carson|e o wilson|aldo leopold|silent spring'],
  ['Nature', 'Botany and gardening', 'robin wall kimmerer|merlin sheldrake'],

  ['Language and writing', 'Grammar and style', 'steven pinker'],
  ['Language and writing', 'Writing craft', 'anne lamott|bird by bird'],

  ['Art and design', 'Design and UX', 'dieter rams|edward tufte'],
  ['Art and design', 'Art history', 'e h gombrich'],

  ['Parenting and relationships', 'Parenting', 'emily oster'],
  ['Parenting and relationships', 'Marriage and couples', 'john gottman|esther perel|gary chapman'],

  // v4: landmark names and titles (an author and their titles stay on one shelf, so they never cancel out)
  ['Philosophy', 'Existentialism', 'jordan peterson|jordan b peterson|maps of meaning'],
  ['Philosophy', 'Ethics', '12 rules for life|twelve rules for life|alain de botton|consolations of philosophy'],
  ['Philosophy', 'Metaphysics', 'sam harris'],
  ['Philosophy', 'Eastern', 'alan watts|j krishnamurti|jiddu krishnamurti|the way of zen|freedom from the known'],
  ['Philosophy', 'Political philosophy', 'byung chul han|the burnout society|slava zizek'],
  ['Psychology', 'Neuroscience', 'iain mcgilchrist|master and his emissary|robert sapolsky|robert m sapolsky|why zebras dont get ulcers'],
  ['Psychology', 'Social', 'coddling of the american mind|the anxious generation'],
  ['Psychology', 'Psychoanalysis', 'man and his symbols|memories dreams reflections'],
  ['Finance', 'Investing', 'principles life and work|poor charlies almanack|diamonds in the dust|vivek kaul|michael lewis|the big short|flash boys|liars poker'],
  ['Finance', 'Options and trading', 'edward thorp|edward o thorp'],
  ['Finance', 'Personal finance', 'lets talk mutual funds|naval ravikant|almanack of naval ravikant'],
  ['Economics', 'Development', 'ruchir sharma|breakout nations'],
  ['Economics', 'Microeconomics', 'tim harford|undercover economist'],
  ['Economics', 'Trade and policy', 'mariana mazzucato|kate raworth|doughnut economics'],
  ['Business', 'Management', 'reed hastings|no rules rules|ed catmull|creativity inc'],
  ['Business', 'Startups', 'reid hoffman|blitzscaling'],
  ['History', 'World history', 'homo deus|21 lessons for the 21st century'],
  ['History', 'Indian history', 'land of the seven rivers|inglorious empire|an era of darkness'],
  ['Health and fitness', '', 'andrew huberman'],
  ['Self-help', 'Productivity', 'oliver burkeman|four thousand weeks|digital minimalism|so good they cant ignore you'],
  ['Biography', 'Founders and leaders', 'ron chernow|nelson mandela|long walk to freedom'],
  ['Biography', 'Memoir', 'michelle obama|diary of a young girl|a p j abdul kalam|apj abdul kalam'],
  ['Politics', 'Geopolitics', 'tim marshall|prisoners of geography|s jaishankar|the india way'],
  ['Religion', 'Hinduism', 'eknath easwaran'],
  ['Religion', 'Comparative', 'huston smith'],
  ['Fiction', 'Fantasy', 'amish tripathi|immortals of meluha|secret of the nagas|oath of the vayuputras'],
  ['Fiction', 'Sci-fi', 'andy weir|project hail mary|three body problem'],
  ['Fiction', 'Mystery and thriller', 'dan brown|da vinci code'],
  ['Fiction', 'Literary', 'khaled hosseini|the kite runner|a thousand splendid suns|elena ferrante']
];

// Titles made of everyday words. They count only when they are the whole main title ("Principles.pdf",
// "Principles: Life and Work") and no known author is named, so "Principles of Economics" is left alone.
const EXACT_TITLES = [
  ['Finance', 'Investing', 'principles|most important thing'],
  ['Finance', 'Options and trading', 'skin in the game'],
  ['Finance', 'Personal finance', 'same as ever'],
  ['Philosophy', 'Ethics', 'beyond order'],
  ['Philosophy', 'Metaphysics', 'waking up'],
  ['Psychology', 'Neuroscience', 'behave'],
  ['History', 'World history', 'nexus'],
  ['History', 'Indian history', 'the anarchy'],
  ['Medicine', 'Oncology', 'the gene']
];
// A surname too common to match anywhere: it must stand alone between separators or in the author field.
const EXACT_NAMES = [['Philosophy', 'Eastern', 'krishnamurti']];

const SPECIAL = [
  [/c\+\+/gi, ' cplusplus '],
  [/c#/gi, ' csharp '],
  [/s\s*&\s*p/gi, ' sandp '],
  [/p\s*&\s*l/gi, ' pandl '],
  [/f\s*&\s*o/gi, ' fando '],
  [/\bp\s*\/\s*e\b/gi, ' peratio '],
  [/\btcp\s*\/\s*ip\b/gi, ' tcpip '],
  [/\bci\s*\/\s*cd\b/gi, ' ci cd '],
  [/\be-commerce\b/gi, ' ecommerce '],
  [/\bsci-fi\b/gi, ' scifi '],
  [/\bself-help\b/gi, ' self help '],
  [/\bself-improvement\b/gi, ' self improvement '],
  [/\bnon-fiction\b/gi, ' nonfiction ']
];

const TOK_RE = /[\p{L}\p{N}]+/gu;
const EXT_RE = /\.(?:pdf|epub|txt|mobi|azw3|docx?|html?|rtf|md)$/i;
const CAMEL_RE = /([a-z])([A-Z])/g;
const DIACRIT_RE = /[\u0300-\u036f]/g;

function normalize(s, isTitle = false) {
  let out = String(s || '');
  if (isTitle) out = out.replace(EXT_RE, '').replace(CAMEL_RE, '$1 $2');
  for (const [re, rep] of SPECIAL) out = out.replace(re, rep);
  out = out.replace(/[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]+/g, (w) => w.normalize('NFD').replace(DIACRIT_RE, ''));
  return out.toLowerCase();
}

function tokenize(s, isTitle = false) {
  return normalize(s, isTitle).match(TOK_RE) || [];
}

function singular(w) {
  const n = w.length;
  if (n < 4 || w[n - 1] !== 's') return '';
  if (w.endsWith('ss') || w.endsWith('us') || w.endsWith('is') || w.endsWith('ics')) return '';
  if (n > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (n > 4 && (w.endsWith('ches') || w.endsWith('shes') || w.endsWith('xes') || w.endsWith('zes') || w.endsWith('ses'))) return w.slice(0, -2);
  return w.slice(0, -1);
}

// Build lookup tables once at module load.
const TERM_MAP = new Map();
const AUTHOR_MAP = new Map();
const FIRST_TERM = new Set();
const FIRST_AUTH = new Set();
let MAX_N = 1, MAX_AUTH_N = 1, NEXT_ID = 1;

function indexList(map, firstSet, shelfIdx, topicIdx, listStr, weight, isAuthor) {
  for (const raw of listStr.split('|')) {
    const toks = tokenize(raw);
    if (!toks.length) continue;
    const key = toks.join(' ');
    let arr = map.get(key);
    if (!arr) { arr = []; map.set(key, arr); }
    if (arr.some((e) => e[0] === shelfIdx && e[1] === topicIdx)) continue;
    const id = NEXT_ID++;
    arr.push(isAuthor ? [shelfIdx, topicIdx, id] : [shelfIdx, topicIdx, weight, id]);
    if (toks.length > 1) {
      firstSet.add(toks[0]);
      if (isAuthor) { if (toks.length > MAX_AUTH_N) MAX_AUTH_N = toks.length; }
      else { if (toks.length > MAX_N) MAX_N = toks.length; }
    }
  }
}

for (const [shelf, s3, s2, s1] of LEX) {
  const i = IDX[shelf];
  indexList(TERM_MAP, FIRST_TERM, i, 0, s3, 3, false);
  indexList(TERM_MAP, FIRST_TERM, i, 0, s2, 2, false);
  indexList(TERM_MAP, FIRST_TERM, i, 0, s1, 1, false);
}
for (const [shelf, topic, weight, list] of TOPIC_LEX) {
  const si = IDX[shelf], ti = TOPIC_IDX[si].get(topic) || 0;
  if (ti) indexList(TERM_MAP, FIRST_TERM, si, ti, list, weight, false);
}
for (const [shelf, topic, list] of AUTHORS) {
  const si = IDX[shelf], ti = topic ? (TOPIC_IDX[si].get(topic) || 0) : 0;
  indexList(AUTHOR_MAP, FIRST_AUTH, si, ti, list, 1, true);
}
const exactMap = (rows) => new Map(rows.flatMap(([shelf, topic, list]) => {
  const si = IDX[shelf];
  return list.split('|').map((k) => [k, [si, TOPIC_IDX[si].get(topic) || 0, k.includes(' ') ? 12 : 8]]); // one word alone is weaker evidence
}));
const EXACT_TITLE_MAP = exactMap(EXACT_TITLES), EXACT_NAME_MAP = exactMap(EXACT_NAMES);
const SEG_RE = /\s+[-–—|]+\s+|[:;,()[\]{}]|_\s|_-_|\s+by\s+/i;

// "Man's Search" and "Man_s Search" both arrive as man + s: scan the glued spelling (mans) as well.
function scanAuthors(toks, onHit) {
  scanTokens(toks, AUTHOR_MAP, FIRST_AUTH, MAX_AUTH_N, onHit);
  if (!toks.some((w, i) => i && (w === 's' || w === 't' || w === 're'))) return;
  const glued = [];
  for (const w of toks) {
    if (glued.length && (w === 's' || w === 't' || w === 're')) glued[glued.length - 1] += w;
    else glued.push(w);
  }
  scanTokens(glued, AUTHOR_MAP, FIRST_AUTH, MAX_AUTH_N, onHit);
}

function exactHit(rawTitle, rawAuthor) {
  const segs = rawTitle.replace(EXT_RE, '').split(SEG_RE).map((x) => tokenize(x, true).join(' ')).filter(Boolean);
  for (const x of [...segs, tokenize(rawAuthor).join(' ')]) { const hit = EXACT_NAME_MAP.get(x); if (hit) return hit; }
  // the app passes the book's title and its file name in one string: "Nexus Nexus.epub"
  const main = (segs[0] || '').replace(/^(.+) \1$/, '$1');
  return EXACT_TITLE_MAP.get(main) || EXACT_TITLE_MAP.get(main.replace(/^the /, ''));
}

/* ---------- Paper field + topic index & arXiv categories ---------- */

const ARXIV_CAT_RE = /\b(cs\.[A-Z]{2}|q-fin\.[A-Z]{2}|econ\.[A-Z]{2}|stat\.[A-Z]{2}|math\.[A-Z]{2}|q-bio\.[A-Z]{2}|physics\.[a-z-]+|astro-ph(?:\.[A-Z]{2})?|cond-mat(?:\.[a-z-]+)?|hep-(?:th|ph|ex|lat)|quant-ph|gr-qc|nucl-(?:th|ex))\b/;

const ARXIV_MAP = {
  'cs.CL': ['AI and computing', 'Language models'],
  'cs.CV': ['AI and computing', 'Vision'],
  'cs.LG': ['AI and computing', 'Machine learning'],
  'cs.AI': ['AI and computing', 'Machine learning'],
  'cs.RO': ['Engineering', 'Robotics and control'],
  'cs.CR': ['AI and computing', 'Systems and security'],
  'cs.DC': ['AI and computing', 'Systems and security'],
  'cs.OS': ['AI and computing', 'Systems and security'],
  'cs.DB': ['AI and computing', 'Systems and security'],
  'cs.DS': ['AI and computing', 'Algorithms'],
  'cs.CC': ['AI and computing', 'Algorithms'],
  'q-fin.PR': ['Finance', 'Options and volatility'],
  'q-fin.PM': ['Finance', 'Portfolio and quant'],
  'q-fin.RM': ['Finance', 'Risk'],
  'q-fin.TR': ['Finance', 'Market microstructure'],
  'q-fin.ST': ['Finance', 'Asset pricing'],
  'q-fin.CP': ['Finance', 'Options and volatility'],
  'q-fin.MF': ['Finance', 'Options and volatility'],
  'q-fin.EC': ['Economics', ''],
  'econ.EM': ['Economics', 'Econometrics'],
  'econ.GN': ['Economics', 'Macroeconomics'],
  'econ.TH': ['Economics', ''],
  'stat.ML': ['AI and computing', 'Machine learning'],
  'stat.ME': ['Maths', 'Probability and stats'],
  'stat.TH': ['Maths', 'Probability and stats'],
  'math.PR': ['Maths', 'Probability and stats'],
  'math.ST': ['Maths', 'Probability and stats'],
  'math.NT': ['Maths', 'Number theory'],
  'math.AG': ['Maths', 'Geometry and topology'],
  'math.GT': ['Maths', 'Geometry and topology'],
  'math.AT': ['Maths', 'Geometry and topology'],
  'math.CA': ['Maths', 'Analysis'],
  'math.FA': ['Maths', 'Analysis'],
  'math.AP': ['Maths', 'Analysis'],
  'math.AC': ['Maths', 'Algebra'],
  'math.GR': ['Maths', 'Algebra'],
  'quant-ph': ['Physics', 'Quantum'],
  'gr-qc': ['Physics', 'Astrophysics'],
  'q-bio.GN': ['Biology', 'Genomics and CRISPR'],
  'q-bio.NC': ['Biology', 'Neuroscience'],
  'q-bio.CB': ['Biology', 'Cell and molecular'],
  'q-bio.PE': ['Biology', 'Ecology and evolution']
};

function arxivCategory(text) {
  const m = ARXIV_CAT_RE.exec(text);
  if (!m) return null;
  const code = m[1];
  if (ARXIV_MAP[code]) return ARXIV_MAP[code];
  if (code.startsWith('cs.')) return ['AI and computing', ''];
  if (code.startsWith('q-fin.')) return ['Finance', ''];
  if (code.startsWith('econ.')) return ['Economics', ''];
  if (code.startsWith('math.')) return ['Maths', ''];
  if (code.startsWith('astro-ph')) return ['Physics', 'Astrophysics'];
  if (code.startsWith('cond-mat')) return ['Physics', 'Condensed matter'];
  if (code.startsWith('hep-') || code.startsWith('nucl-')) return ['Physics', 'Particle physics'];
  if (code.startsWith('physics.')) return ['Physics', ''];
  if (code.startsWith('q-bio.')) return ['Biology', ''];
  return null;
}

const PAPER_LEX = [
  ['AI and computing', 'Language models', 'language model|llm|large language model|transformer|attention mechanism|self attention|perplexity|tokenization|prompting|fine tuning|bert|gpt|rag|machine translation|natural language processing|nlp'],
  ['AI and computing', 'Vision', 'computer vision|image classification|object detection|segmentation|convolutional neural|diffusion model|image generation|visual recognition|resnet|vit'],
  ['AI and computing', 'Reinforcement learning', 'reinforcement learning|markov decision|policy gradient|q learning|bandit|reward model|rlhf|actor critic'],
  ['AI and computing', 'Systems and security', 'distributed systems|consensus|database|compiler|operating system|cryptography|zero knowledge|cybersecurity|malware|intrusion detection|gpu kernel|latency'],
  ['AI and computing', 'Machine learning', 'machine learning|deep learning|neural network|neural networks|gradient descent|backpropagation|classification|clustering|representation learning|autoencoder|generalization'],
  ['AI and computing', 'Algorithms', 'algorithm|algorithms|complexity|np hard|approximation algorithm|graph algorithm|data structure|time complexity|lower bound'],

  ['Finance', 'Options and volatility', 'option|options|implied volatility|volatility skew|volatility surface|black scholes|stochastic volatility|heston|derivatives|hedging|delta hedging|variance swap|nifty options'],
  ['Finance', 'Asset pricing', 'asset pricing|equity return|cross sectional|fama french|factor model|momentum|anomaly|anomalies|risk premium|expected return|capm|alpha|sharpe ratio|financial economics'],
  ['Finance', 'Market microstructure', 'market microstructure|order book|limit order|bid ask|liquidity|high frequency trading|price discovery|market maker|slippage'],
  ['Finance', 'Risk', 'credit risk|value at risk|var|expected shortfall|systemic risk|default probability|tail risk|stress testing|basel'],
  ['Finance', 'Corporate finance', 'corporate finance|capital structure|dividend policy|mergers and acquisitions|ipo|corporate governance|earnings management|firm value'],
  ['Finance', 'Portfolio and quant', 'portfolio optimization|mean variance|backtest|quantitative finance|factor investing|risk parity|rebalancing'],

  ['Economics', 'Macroeconomics', 'macroeconomic|macroeconomics|gdp|business cycle|fiscal policy|dsge|output gap|recession|aggregate demand|sovereign debt'],
  ['Economics', 'Monetary policy', 'monetary policy|central bank|inflation|interest rate|exchange rate|repo rate|quantitative easing|taylor rule|policy shock|monetary transmission'],
  ['Economics', 'Development', 'development economics|poverty|microfinance|intergenerational mobility|developing countries|inequality|human capital|randomized evaluation'],
  ['Economics', 'Labor and public', 'labor market|labour market|wages|unemployment|minimum wage|taxation|public finance|welfare|health insurance'],
  ['Economics', 'Trade', 'international trade|tariffs|comparative advantage|export|import|global value chain|balance of payments|fdi'],
  ['Economics', 'Econometrics', 'econometrics|econometric|causal inference|difference in differences|instrumental variable|regression discontinuity|panel data|time series|jel classification'],

  ['Medicine', 'Clinical trials', 'clinical trial|randomized controlled|placebo|double blind|cohort study|meta analysis|patient outcomes|hazard ratio|kaplan meier|survival analysis'],
  ['Medicine', 'Oncology', 'oncology|carcinoma|tumor|tumour|cancer|chemotherapy|immunotherapy|metastasis|leukemia|melanoma|biomarker'],
  ['Medicine', 'Cardiology', 'cardiology|myocardial infarction|hypertension|arrhythmia|heart failure|atherosclerosis|stroke|ecg'],
  ['Medicine', 'Epidemiology', 'epidemiology|epidemiological|incidence|prevalence|mortality|pandemic|outbreak|vaccine|vaccination|public health|transmission'],
  ['Medicine', 'Neurology', 'neurology|alzheimer|parkinson|epilepsy|dementia|neurodegenerative|mri|eeg|brain'],
  ['Medicine', 'Pharmacology', 'pharmacology|pharmacokinetics|drug discovery|dosage|antibiotic|antiviral|toxicity|adverse event'],

  ['Physics', 'Quantum', 'quantum|qubit|entanglement|hamiltonian|wavefunction|decoherence|quantum computing|quantum field|schrodinger'],
  ['Physics', 'Astrophysics', 'astrophysics|cosmology|black hole|galaxy|supernova|exoplanet|dark matter|dark energy|gravitational wave|redshift'],
  ['Physics', 'Condensed matter', 'condensed matter|superconductor|superconductivity|graphene|topological insulator|ferromagnetism|lattice|phonon'],
  ['Physics', 'Particle physics', 'particle physics|higgs|quark|lepton|collider|standard model|neutrino|boson'],
  ['Physics', 'Optics and fluids', 'optics|photonics|laser|fluid dynamics|turbulence|navier stokes|plasma|thermodynamics'],

  ['Maths', 'Analysis', 'real analysis|complex analysis|functional analysis|hilbert space|banach|pde|partial differential|sobolev|fourier|measure theory'],
  ['Maths', 'Algebra', 'group theory|ring theory|field theory|galois|cohomology|homological|lie algebra|representation theory|module'],
  ['Maths', 'Probability and stats', 'probability|stochastic|markov|martingale|brownian motion|bayesian|asymptotic|estimator|hypothesis test|central limit'],
  ['Maths', 'Geometry and topology', 'manifold|topology|riemannian|algebraic geometry|homotopy|knot|curvature|symplectic'],
  ['Maths', 'Number theory', 'number theory|prime|riemann zeta|modular form|elliptic curve|diophantine|combinatorics'],

  ['Biology', 'Genomics and CRISPR', 'genome|genomics|crispr|gene expression|sequencing|rna seq|transcriptomics|epigenetics|dna|mutation'],
  ['Biology', 'Neuroscience', 'neuroscience|neuron|synapse|cortex|hippocampus|neural circuit|electrophysiology'],
  ['Biology', 'Cell and molecular', 'protein folding|cell biology|mitochondria|ribosome|enzyme|signaling pathway|stem cell|microbiology'],
  ['Biology', 'Ecology and evolution', 'ecology|evolution|phylogeny|biodiversity|species|ecosystem|natural selection|population genetics'],

  ['Psychology', 'Cognitive', 'cognitive|working memory|attention|perception|decision making|heuristics|cognitive bias|executive function'],
  ['Psychology', 'Clinical', 'depression|anxiety|ptsd|psychotherapy|cbt|schizophrenia|mental health|clinical psychology'],
  ['Psychology', 'Social', 'social psychology|prejudice|conformity|persuasion|attitude|intergroup|empathy'],
  ['Psychology', 'Behavioral', 'behavioral|behavioural|conditioning|reinforcement|habit|addiction|choice'],

  ['Engineering', 'Electrical and signal', 'signal processing|circuit|vlsi|antenna|power electronics|wireless|5g|mimo|radar|semiconductor'],
  ['Engineering', 'Mechanical and fluid', 'finite element|heat transfer|aerodynamics|combustion|turbomachinery|structural mechanics|fatigue'],
  ['Engineering', 'Robotics and control', 'robotics|control theory|autonomous|slam|trajectory|pid|mpc|manipulator|drone'],
  ['Engineering', 'Materials', 'materials science|alloy|polymer|nanomaterial|battery|lithium|composite|corrosion'],

  ['Social science', 'Political science', 'political science|democracy|election|voting|legislature|geopolitics|authoritarian|public policy'],
  ['Social science', 'Sociology', 'sociology|social network|stratification|ethnography|urbanization|migration|gender|class'],
  ['Social science', 'Education', 'education|student achievement|curriculum|pedagogy|schooling|higher education|teacher'],
  ['Social science', 'Demographics', 'demographics|fertility|census|population|aging|household survey'],

  ['Law', 'Constitutional', 'constitutional law|judicial review|supreme court|fundamental rights|constitution'],
  ['Law', 'Corporate and regulatory', 'securities regulation|antitrust|corporate law|intellectual property|patent|compliance|bankruptcy'],
  ['Law', 'International', 'international law|treaty|human rights|arbitration|jurisdiction|sovereignty'],
  ['Law', 'Criminal', 'criminal law|sentencing|policing|evidence|prosecution|incarceration'],

  ['Chemistry', 'Organic', 'organic synthesis|catalysis|ligand|stereochemistry|polymerization|alkene|aromatic'],
  ['Chemistry', 'Physical', 'spectroscopy|electrochemistry|kinetics|molecular dynamics|density functional|dft|adsorption'],
  ['Chemistry', 'Biochemistry', 'biochemistry|enzyme kinetics|metabolism|peptide|lipid|binding affinity'],
  ['Chemistry', 'Materials', 'perovskite|metal organic framework|mof|nanoparticle|electrolyte|catalyst'],

  ['Earth and climate', 'Climate', 'climate change|global warming|greenhouse gas|carbon emissions|ipcc|radiative forcing|aerosol'],
  ['Earth and climate', 'Geology', 'geology|seismic|earthquake|tectonic|volcanic|stratigraphy|mineral'],
  ['Earth and climate', 'Oceanography', 'oceanography|ocean circulation|el nino|sea level|coral|marine']
];

const PAPER_MAP = new Map();
const FIRST_PAPER = new Set();
let MAX_PAPER_N = 1;
for (const [field, topic, list] of PAPER_LEX) {
  const fi = PF_IDX[field], ti = PT_IDX[fi]?.get(topic) || 0;
  for (const raw of list.split('|')) {
    const toks = tokenize(raw);
    if (!toks.length) continue;
    const key = toks.join(' ');
    let arr = PAPER_MAP.get(key);
    if (!arr) { arr = []; PAPER_MAP.set(key, arr); }
    if (arr.some((e) => e[0] === fi && e[1] === ti)) continue;
    arr.push([fi, ti, NEXT_ID++]);
    if (toks.length > 1) {
      FIRST_PAPER.add(toks[0]);
      if (toks.length > MAX_PAPER_N) MAX_PAPER_N = toks.length;
    }
  }
}

/* ---------- Scored Kind Classification (book | paper | article | document) ---------- */

// Paper signals
const RE_ARXIV_EXPLICIT = /\barxiv\s*[:/]?\s*\d{4}\.\d{4,5}(?:v\d+)?\b/i;
const RE_ARXIV_NUM = /\b(?:1[0-9]|2[0-9])(?:0[1-9]|1[0-2])\.\d{4,5}(?:v\d+)?\b/;
const RE_DOI_TEXT = /\b10\.\d{4,9}\/[^\s"<>]{3,80}/;
const RE_DOI_TITLE = /\b(?:doi[\s:_-]*)?10\.\d{4,9}[/_][a-z0-9._-]{3,60}/i;
const RE_ISSN = /\bissn[\s:]*\d{4}-\d{3}[\dx]\b/i;
const RE_ABSTRACT = /(?:^|[\r\n])\s*(?:[Aa]bstract|ABSTRACT|A\s+B\s+S\s+T\s+R\s+A\s+C\s+T)\s*(?:[:.\-—]|[\r\n]+\s*[A-Z]|\s+[A-Z][a-z]{1,15}\s)/;
const RE_ABSTRACT_CAPS = /(?:^|[\r\n])\s*ABSTRACT\b/;
const RE_KEYWORDS = /(?:^|[\r\n])\s*(?:key\s*words|index\s+terms|jel\s+classification|msc\s+classification)\s*[:.\-—]/i;
const RE_NUM_SEC = /(?:^|[\r\n])\s*(?:1\.?\s+introduction|i\.?\s+introduction|2\.?\s+(?:literature\s+review|related\s+work|methodology|methods|background|model|data)|3\.?\s+(?:methodology|methods|data|results|empirical))\b/i;
const RE_REFS_HEAD = /(?:^|[\r\n])\s*(?:\d+\.?\s*)?(?:references|bibliography|works\s+cited)\s*(?:[\r\n]|$)/i;
const RE_CITE_INLINE = /\([A-Z][a-z]{1,24}(?:\s+(?:and|&)\s+[A-Z][a-z]{1,24}|\s+et\s+al\.?),?\s*(?:19|20)\d{2}[a-z]?\)/;
const RE_CITE_NUM = /\[\d{1,3}(?:\s*,\s*\d{1,3})*\]/;
const RE_ET_AL = /\bet\s+al\./i;
const RE_JOURNAL = /\b(?:vol(?:ume)?\.?\s*\d{1,4}\s*,?\s*(?:no\.?|issue)\s*\d{1,4}|pp\.\s*\d{1,5}\s*[-–]\s*\d{1,5}|proceedings\s+of\s+(?:the\s+)?[a-z]+|journal\s+of\s+[a-z]+|quarterly\s+journal\s+of|american\s+economic\s+review|review\s+of\s+financial\s+studies|econometrica|ieee\s+(?:transactions|conference)|neurips|icml|iclr|cvpr|acl\s+20\d\d|aaai|lancet|nejm)\b/i;
const RE_AFFIL = /\b(?:department\s+of\s+[a-z]+|school\s+of\s+[a-z]+|faculty\s+of\s+[a-z]+|institute\s+of\s+technology|corresponding\s+author|@[\w.-]{1,40}\.(?:edu|ac\.[a-z]{2}))\b/i;
const RE_WORKING = /\b(?:nber\s+working\s+paper|ssrn(?:\s+electronic|\s+working|\s*[:#]?\s*\d)?|working\s+paper\s+(?:no\.?|series|#)?\s*\d|discussion\s+paper\s+(?:no\.?|dp)?\s*\d|cepr\s+discussion|imf\s+working\s+paper|rbi\s+working\s+paper|preprint\s+submitted|manuscript\s+received)\b/i;
const RE_PAPER_PHRASE = /\b(?:in\s+this\s+paper,?\s+we|this\s+paper\s+(?:examines|investigates|studies|presents|proposes|analyzes|analyses|shows|explores)|we\s+propose\s+a|robustness\s+checks?|empirical\s+results|literature\s+review)\b/i;
const RE_THESIS = /\b(?:(?:a\s+)?(?:dissertation|thesis)\s+(?:submitted|presented)\s+(?:to|in\s+partial)|in\s+partial\s+fulfillment\s+of\s+the\s+requirements\s+for\s+the\s+degree|doctor\s+of\s+philosophy|master\s+of\s+science\s+thesis)\b/i;

// Book signals
const RE_ISBN = /\bisbn(?:-1[03])?[\s:]*97[89][\d\s-]{9,15}\d\b|\bisbn(?:-10)?[\s:]*(?:\d[\s-]?){9}[\dxX]\b/i;
const RE_COPYRIGHT = /\b(?:all\s+rights\s+reserved|copyright\s*(?:©|\(c\))?\s*(?:19|20)\d\d|first\s+(?:published|edition|printing)|library\s+of\s+congress\s+cataloging|printed\s+in\s+(?:the\s+)?(?:united\s+states|india|uk|great\s+britain)|no\s+part\s+of\s+this\s+(?:book|publication)\s+may\s+be\s+reproduced)\b/i;
const RE_PUBLISHER = /\b(?:penguin|random\s+house|harpercollins|simon\s*&\s*schuster|macmillan|hachette|oxford\s+university\s+press|cambridge\s+university\s+press|mit\s+press|princeton\s+university\s+press|o['’]reilly|mcgraw[\s-]hill|wiley|springer|pearson|addison[\s-]wesley|bloomsbury|vintage\s+books|knopf|farrar|picador|jaico|rupa\s+publications)\b/i;
const RE_BOOK_STRUCT = /(?:^|[\r\n])\s*(?:table\s+of\s+contents|contents|preface|foreword|prologue|epilogue|chapter\s+(?:1|one|i)\b|part\s+(?:1|one|i)\b|book\s+(?:1|one|i)\b)/im;

// Document signals (also map directly to DOC_TYPES!)
const DOC_RULES = [
  ['Bank and tax',
    /\b(?:bank\s+statement|account\s+statement|consolidated\s+account\s+statement|demat\s+holdings|contract\s+note|form\s*16|form\s*26as|income\s+tax\s+return|itr[\s-]?\d|assessment\s+year|tds\s+certificate|payslip|pay\s+slip|salary\s+slip|w-?2\s+form|1099-?(?:misc|nec|int|div))\b/i,
    /\b(?:opening\s+balance|closing\s+balance|ifsc|neft|rtgs|imps|upi|account\s+number|pan\s+number|deductor|gross\s+salary|net\s+pay|earnings\s+and\s+deductions|tax\s+deducted\s+at\s+source)\b/i
  ],
  ['Bills and receipts',
    /\b(?:electricity|water|gas|power|utility|broadband|internet|mobile|phone|telephone|postpaid|prepaid|wifi|cable|dth|credit\s*card|hospital|medical|hotel|restaurant|maintenance|rent)\s+bill\b|\b(?:tax\s+)?invoice\b|\b(?:payment\s+|fee\s+|order\s+|booking\s+)?receipt\b|\bbill\s+(?:no|number|date|summary)\b|\bamount\s+(?:payable|due)\b|\btotal\s+(?:payable|due|amount)\b|\bgstin\b|\bsubtotal\b.*\btotal\b/i,
    /\b(?:due\s+date|billing\s+period|meter\s+reading|consumer\s+no|invoice\s+no|receipt\s+no|received\s+with\s+thanks|paid\s+via|cgst|sgst|igst)\b/i
  ],
  ['Certificates and tickets',
    /\b(?:e-?ticket|electronic\s+reservation\s+slip|boarding\s+pass|train\s+ticket|flight\s+ticket|bus\s+ticket|movie\s+ticket|pnr[\s:]*\d|irctc|booking\s+confirmation|itinerary\s+receipt|certificate\s+of\s+(?:completion|achievement|participation|registration|incorporation|birth|marriage)|this\s+is\s+to\s+certify\s+that|degree\s+certificate|diploma\s+certificate|marksheet|transcript\s+of\s+records)\b/i,
    /\b(?:passenger|coach|berth|seat\s+no|gate\s+no|boarding\s+time|departure|arrival|flight\s+no|train\s+no|valid\s+photo\s+id|awarded\s+to|hereby\s+certifies)\b/i
  ],
  ['Contracts and forms',
    /\b(?:lease\s+agreement|rental\s+agreement|employment\s+agreement|non[\s-]?disclosure\s+agreement|nda|service\s+agreement|memorandum\s+of\s+understanding|mou|power\s+of\s+attorney|terms\s+and\s+conditions|application\s+form|registration\s+form|claim\s+form|consent\s+form|affidavit|indemnity\s+bond)\b/i,
    /\b(?:this\s+agreement\s+is\s+(?:made|entered)|hereinafter\s+referred\s+to|whereas|witnesseth|lessor|lessee|party\s+of\s+the\s+first\s+part|in\s+witness\s+whereof|authorized\s+signatory|signature\s+of\s+applicant)\b/i
  ],
  ['Manuals',
    /\b(?:user\s+manual|owner'?s?\s+manual|instruction\s+manual|installation\s+(?:manual|guide)|operating\s+instructions|quick\s+start\s+guide|service\s+manual|reference\s+manual|technical\s+manual|product\s+manual|datasheet|data\s+sheet|safety\s+precautions)\b/i,
    /\b(?:troubleshooting|specifications|warranty|unboxing|getting\s+started|warning:\s+to\s+reduce|care\s+and\s+maintenance|model\s+no|serial\s+no|fcc\s+compliance)\b/i
  ],
  ['Reports',
    /\b(?:annual\s+report|integrated\s+annual\s+report|quarterly\s+results|earnings\s+(?:call|release|presentation)|investor\s+presentation|board(?:'s|\s+of\s+directors)?\s+report|financial\s+results\s+for\s+the\s+(?:quarter|year)|audit\s+report|inspection\s+report|project\s+report|status\s+report|market\s+report|equity\s+research\s+report|corporate\s+governance\s+report)\b/i,
    /\b(?:standalone\s+(?:balance\s+sheet|financial\s+statements)|consolidated\s+financial\s+statements|independent\s+auditor|management\s+discussion\s+and\s+analysis|md&a|fiscal\s+year|fy\s*20\d\d|q[1-4]\s*fy\d\d|executive\s+summary)\b/i
  ],
  ['Slides',
    /\b(?:slide\s+deck|presentation\s+deck|pitch\s+deck|keynote\s+slides|lecture\s+slides|workshop\s+slides|quarterly\s+review\s+deck|strategy\s+deck)\b/i,
    /\b(?:agenda|key\s+takeaways|next\s+steps|thank\s+you\s*[!?]?\s*questions|q\s*&\s*a|confidential\s*[-–]\s*internal)\b/i
  ],
  ['Study notes',
    /\b(?:lecture\s+notes|lecture\s+\d+\s*[:\-–]|class\s+notes|study\s+notes|revision\s+notes|course\s+handout|handout\s+\d+|cheat\s+sheet|formula\s+sheet|lab\s+manual|problem\s+set\s+\d+|homework\s+\d+|assignment\s+\d+|syllabus)\b/i,
    /\b(?:instructor|professor|ta:|office\s+hours|due\s+date|week\s+\d+|fall\s+20\d\d|spring\s+20\d\d|semester|course\s+outline)\b/i
  ],
  ['Question papers',
    /\b(?:question\s+paper|exam\s+paper|examination\s+paper|sample\s+paper|model\s+paper|previous\s+year\s+paper|mock\s+test|test\s+booklet|solved\s+papers?|prelims\s+20\d\d|mains\s+20\d\d)\b/i,
    /\b(?:time\s+allowed|maximum\s+marks|max\.?\s*marks|answer\s+all\s+questions|attempt\s+any|multiple\s+choice|negative\s+marking|instructions\s+to\s+candidates|q\.?\s*1\.)\b/i
  ],
  ['Resumes and CVs',
    /\b(?:curriculum\s+vitae|resume|résumé)\b/i,
    /\b(?:work\s+experience|professional\s+experience|technical\s+skills|education\s+and\s+qualifications|references\s+available|linkedin\.com\/in\/|github\.com\/)\b/i
  ]
];

const RE_UTIL_DOC = /\b(?:electricity|water|gas|power|utility|broadband|internet|mobile|phone|telephone|postpaid|prepaid|wifi|cable|dth|credit\s*card|hospital|medical|hotel|restaurant|maintenance|rent)\s+bill\b|\b(?:tax\s+)?invoice\b|\b(?:payment\s+|fee\s+|order\s+|booking\s+)?receipt\b|\b(?:e-?ticket|boarding\s+pass|train\s+ticket|flight\s+ticket|bus\s+ticket|movie\s+ticket|pnr)\b|\b(?:payslip|pay\s+slip|salary\s+slip)\b/i;

// Narrative dialogue cues for Fiction.
const RE_QUOTE = /["“][^"”\n]{10,240}["”]/g;
const RE_DIALOG_ATTR = /\b(?:he|she)\s+(?:said|asked|replied|whispered|murmured|muttered|shouted|cried|answered|exclaimed)\b/gi;
const RE_LIT_ACTION = /\b(?:he|she)\s+(?:whispered|murmured|muttered|stared|frowned|shrugged|glanced|sighed|trembled|shivered|nodded)\b/gi;
const RE_HIST_OF = /\bhistory\s+of\b/;

/**
 * Scored kind decision: returns { kind: 'book'|'paper'|'article'|'document', docType: string|null }.
 * Never relies on file extension alone; combines content, structural, and metadata evidence.
 */
export function classifyKind({ title, author, folder, text, article, pages, epub, slides, twoCol } = {}) {
  if (article) return { kind: 'article', docType: null };

  const rawTitle = String(title || '');
  const rawText = String(text || '').slice(0, 12000);
  const head = rawText.slice(0, 4000);
  const hay = `${rawTitle}\n${head}`;
  const pg = Number(pages) || 0;

  let paperScore = 0;
  let bookScore = 0;
  let docScore = 0;

  // --- Paper evidence ---
  const hasArxiv = RE_ARXIV_EXPLICIT.test(rawTitle) || RE_ARXIV_EXPLICIT.test(head) ||
    (RE_ARXIV_NUM.test(rawTitle) && (RE_ABSTRACT.test(head) || /v\d+\b/i.test(rawTitle)));
  const hasArxivCat = ARXIV_CAT_RE.test(hay);
  const hasDoi = RE_DOI_TITLE.test(rawTitle) || RE_DOI_TEXT.test(rawText);
  const hasIssn = RE_ISSN.test(head);
  const hasAbstract = RE_ABSTRACT.test(head) || RE_ABSTRACT_CAPS.test(head);
  const hasWorking = RE_WORKING.test(rawTitle) || RE_WORKING.test(head);
  const hasThesis = RE_THESIS.test(head);
  const hasRefs = RE_REFS_HEAD.test(rawText);
  const hasCite = RE_CITE_INLINE.test(rawText) || RE_CITE_NUM.test(rawText);
  const hasEtAl = RE_ET_AL.test(rawText);
  const hasJournal = RE_JOURNAL.test(head);
  const hasAffil = RE_AFFIL.test(head);
  const hasKeywords = RE_KEYWORDS.test(head);
  const hasNumSec = RE_NUM_SEC.test(rawText);
  const hasPaperPhrase = RE_PAPER_PHRASE.test(head);

  if (hasArxiv) paperScore += 6.0;
  if (hasArxivCat) paperScore += 4.0;
  if (hasDoi) paperScore += 4.5;
  if (hasIssn) paperScore += 3.0;
  if (hasWorking) paperScore += 5.5;
  if (hasThesis) paperScore += 6.0;
  if (hasAbstract) paperScore += 3.5;
  if (hasKeywords) paperScore += 2.5;
  if (hasNumSec) paperScore += 2.0;
  if (hasRefs) paperScore += 2.5;
  if (hasCite) paperScore += 1.5;
  if (hasEtAl) paperScore += 1.5;
  if (hasJournal) paperScore += 2.5;
  if (hasAffil) paperScore += 2.0;
  if (hasPaperPhrase) paperScore += 2.0;
  if (twoCol) paperScore += 2.0;
  if (pg >= 4 && pg <= 80 && (hasAbstract || hasArxiv || hasDoi || hasWorking)) paperScore += 1.5;

  const fInfo = folderShelf(folder, false);
  if (fInfo.exact === RP) paperScore += 6.0;

  // --- Document evidence (and best docType) ---
  let bestDocType = null, bestDocTypeScore = 0;
  for (const [dtype, strongRe, medRe] of DOC_RULES) {
    let s = 0;
    if (strongRe.test(rawTitle)) s += 6.5;
    if (strongRe.test(head)) s += 5.5;
    if (medRe.test(rawTitle)) s += 2.5;
    if (medRe.test(head)) s += 3.0;
    // Count distinct medium matches in head for stronger signal
    if (s > 0 && dtype === 'Slides' && slides) s += 3.5;
    if (s > bestDocTypeScore) { bestDocTypeScore = s; bestDocType = dtype; }
  }
  if (slides && !bestDocType) {
    bestDocType = 'Slides';
    bestDocTypeScore = 4.5;
  } else if (slides && bestDocType === 'Slides') {
    bestDocTypeScore = Math.max(bestDocTypeScore, 6.0);
  }
  // Short restaurant menu or generic utility doc
  if (RE_UTIL_DOC.test(rawTitle)) {
    docScore += 7.0;
    if (!bestDocType) {
      bestDocType = /\b(?:ticket|boarding\s+pass|pnr)\b/i.test(rawTitle) ? 'Certificates and tickets' :
        /\b(?:payslip|pay\s+slip|salary\s+slip)\b/i.test(rawTitle) ? 'Bank and tax' : 'Bills and receipts';
    }
  }
  docScore += bestDocTypeScore;

  // --- Book evidence ---
  if (RE_ISBN.test(rawText) || RE_ISBN.test(rawTitle)) bookScore += 5.5;
  if (RE_COPYRIGHT.test(head)) bookScore += 4.5;
  if (RE_PUBLISHER.test(head)) bookScore += 3.0;
  if (RE_BOOK_STRUCT.test(head)) bookScore += (/\bchapter\s+(?:2|two|ii)\b/i.test(rawText) || docScore === 0) ? 5.0 : 3.0;
  if (fInfo.exact >= 0 && fInfo.exact !== RP && docScore === 0) bookScore += 5.0;
  if (epub) bookScore += 3.5;
  if (pg >= 60 && !hasThesis && bestDocType !== 'Reports' && bestDocType !== 'Manuals') bookScore += 3.0;
  if (pg >= 120 && !hasThesis && bestDocType !== 'Reports' && bestDocType !== 'Manuals') bookScore += 2.0;

  // Strong book author/title match boosts bookScore (unless strong paper/doc)
  const titleToks = tokenize(rawTitle, true);
  if (titleToks.length) {
    let authHit = false;
    scanAuthors(titleToks, () => { authHit = true; });
    if (authHit) bookScore += 4.5;
  }
  if (author) {
    const aToks = tokenize(author, false);
    let authHit = false;
    scanTokens(aToks, AUTHOR_MAP, FIRST_AUTH, MAX_AUTH_N, () => { authHit = true; });
    if (authHit) bookScore += 4.5;
  }
  // Dialogue narrative prose -> book
  if (rawText) {
    const quotes = (rawText.match(RE_QUOTE) || []).length;
    const attrs = (rawText.match(RE_DIALOG_ATTR) || []).length;
    if (quotes >= 3 && attrs >= 2) bookScore += 5.0;
  }

  // Textbook guard: ISBN + copyright + Table of Contents beats stray "abstract" in prose
  if (bookScore >= 8.0 && paperScore < 8.5 && !hasArxiv && !hasDoi && !hasWorking && !hasThesis) {
    paperScore *= 0.4;
  }

  // Pick winner by score
  const MIN_KIND = 4.5;
  if (paperScore >= MIN_KIND && paperScore >= bookScore && paperScore >= docScore) {
    return { kind: 'paper', docType: null };
  }
  if (docScore >= MIN_KIND && docScore > bookScore && docScore > paperScore) {
    return { kind: 'document', docType: bestDocType };
  }
  if (bookScore >= MIN_KIND && bookScore >= docScore && bookScore >= paperScore) {
    return { kind: 'book', docType: null };
  }

  // Unsure fallback: book if 60+ pages or EPUB, otherwise document (or book if pages unknown and no doc cues? Wait: spec says "Unsure = book if 60+ pages or EPUB, otherwise document")
  if (pg >= 60 || epub) return { kind: 'book', docType: null };
  if (pg > 0) return { kind: 'document', docType: bestDocType };
  // If pages === 0 (e.g. title-only call without page count): check if it has docType, else book
  if (bestDocType && docScore >= 3.0) return { kind: 'document', docType: bestDocType };
  return { kind: 'book', docType: null };
}

function classifyPaperField(rawTitle, rawText, subjects) {
  const hay = `${rawTitle}\n${rawText.slice(0, 4000)}`;
  const ax = arxivCategory(hay);

  const fScores = new Float64Array(PAPER_FIELDS.length);
  const tScores = new Array(PAPER_FIELDS.length);
  const addPT = (fi, ti, val) => {
    fScores[fi] += val;
    if (!ti) return;
    let arr = tScores[fi];
    if (!arr) arr = tScores[fi] = new Float64Array((PAPER_TOPICS[PAPER_FIELDS[fi]]?.length || 0) + 1);
    arr[ti] += val;
  };

  if (ax) {
    const fi = PF_IDX[ax[0]];
    const ti = ax[1] ? (PT_IDX[fi]?.get(ax[1]) || 0) : 0;
    if (fi !== undefined) addPT(fi, ti, 12.0);
  }

  const titleToks = tokenize(rawTitle, true);
  if (titleToks.length) {
    const seen = new Set();
    scanTokens(titleToks, PAPER_MAP, FIRST_PAPER, MAX_PAPER_N, (hits) => {
      for (const [fi, ti, id] of hits) {
        if (seen.has(id)) continue;
        seen.add(id);
        addPT(fi, ti, 4.0);
      }
    });
  }

  if (subjects) {
    const subToks = tokenize(Array.isArray(subjects) ? subjects.join(' ') : String(subjects), false);
    if (subToks.length) {
      const seen = new Set();
      scanTokens(subToks, PAPER_MAP, FIRST_PAPER, MAX_PAPER_N, (hits) => {
        for (const [fi, ti, id] of hits) {
          if (seen.has(id)) continue;
          seen.add(id);
          addPT(fi, ti, 4.0);
        }
      });
    }
  }

  if (rawText) {
    const textToks = tokenize(rawText, false);
    const counts = new Map();
    const decay = [1.0, 0.35, 0.15];
    const lenFactor = 1 / Math.sqrt(Math.max(1, textToks.length / 250));
    scanTokens(textToks, PAPER_MAP, FIRST_PAPER, MAX_PAPER_N, (hits) => {
      for (const [fi, ti, id] of hits) {
        const c = counts.get(id) || 0;
        if (c >= 3) continue;
        counts.set(id, c + 1);
        addPT(fi, ti, 3.0 * decay[c] * lenFactor);
      }
    });
  }

  let bestF = -1, bestSc = 0, secondSc = 0;
  for (let i = 0; i < PAPER_FIELDS.length; i++) {
    if (fScores[i] > bestSc) { secondSc = bestSc; bestSc = fScores[i]; bestF = i; }
    else if (fScores[i] > secondSc) secondSc = fScores[i];
  }
  if (bestF < 0 || bestSc < 3.0) return { field: null, topic: null };

  let bestTopic = null;
  const arr = tScores[bestF];
  if (arr) {
    let bt = 0, bts = 0, sts = 0;
    const names = PAPER_TOPICS[PAPER_FIELDS[bestF]] || [];
    for (let t = 1; t <= names.length; t++) {
      if (arr[t] > bts) { sts = bts; bts = arr[t]; bt = t; }
      else if (arr[t] > sts) sts = arr[t];
    }
    if (bt && bts >= 3.0 && (sts === 0 || bts >= sts * 1.15)) bestTopic = names[bt - 1];
  }
  return { field: PAPER_FIELDS[bestF], topic: bestTopic };
}

function scanTokens(toks, map, firstSet, maxN, onHit) {
  const len = toks.length;
  for (let i = 0; i < len; i++) {
    const w = toks[i];
    const h1 = map.get(w);
    if (h1) onHit(h1, w);
    else {
      const s = singular(w);
      if (s) { const hs = map.get(s); if (hs) onHit(hs, s); }
    }
    if (!firstSet.has(w)) continue;
    let phrase = w;
    const end = Math.min(len, i + maxN);
    for (let j = i + 1; j < end; j++) {
      const nxt = toks[j];
      const cand = phrase + ' ' + nxt;
      const hm = map.get(cand);
      if (hm) onHit(hm, cand);
      else {
        const sn = singular(nxt);
        if (sn) { const hms = map.get(phrase + ' ' + sn); if (hms) onHit(hms, phrase + ' ' + sn); }
      }
      phrase = cand;
    }
  }
}

function folderShelf(folder, article) {
  if (!folder) return { exact: -1, topic: 0, toks: [] };
  const parts = String(folder).split(/[/\\]+/).map((p) => p.trim()).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    const cleaned = normalize(parts[i], true).replace(/\(\d+\)/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned || GENERIC_FOLDER.has(cleaned)) continue;
    const toks = cleaned.match(TOK_RE) || [];
    if (!toks.length) continue;
    const joined = toks.join(' ');
    if (GENERIC_FOLDER.has(joined)) continue;
    const trimmed = toks.filter((w) => !GENERIC_FOLDER.has(w));
    const key = trimmed.join(' ');
    let hit = FOLDER_MAP.get(joined);
    if (!hit && key) hit = FOLDER_MAP.get(key);
    if (!hit && trimmed.length) {
      for (const w of trimmed) {
        const h = FOLDER_MAP.get(w) ?? FOLDER_MAP.get(singular(w));
        if (h) { hit = h; break; }
      }
    }
    if (hit && hit[0] === RP && article) hit = undefined;
    return { exact: hit ? hit[0] : -1, topic: hit ? hit[1] : 0, toks };
  }
  return { exact: -1, topic: 0, toks: [] };
}

// Strict mapping table from untrusted Open Library / PDF / EPUB subjects to our fixed SHELVES & TOPICS.
const SUBJECT_RULES = [
  [/\b(?:options|futures|derivatives|technical analysis|stock trading|day trading|speculation|commodities)\b/, 'Finance', 'Options and trading'],
  [/\b(?:valuation|discounted cash flow|equity valuation)\b/, 'Finance', 'Valuation'],
  [/\b(?:accounting|bookkeeping|auditing|financial statements|taxation)\b/, 'Finance', 'Accounting'],
  [/\b(?:personal finance|saving and investment|wealth management|retirement planning|budgets, personal)\b/, 'Finance', 'Personal finance'],
  [/\b(?:banks and banking|investment banking|credit|mortgages)\b/, 'Finance', 'Banking'],
  [/\b(?:corporate finance|corporations -- finance|business enterprises -- finance|mergers|venture capital)\b/, 'Finance', 'Corporate finance'],
  [/\b(?:bitcoin|cryptocurrencies|cryptocurrency|blockchain)\b/, 'Finance', 'Crypto'],
  [/\b(?:investments|investing|stocks|securities|mutual funds|portfolio management|wall street|stock exchanges|finance)\b/, 'Finance', 'Investing'],

  [/\b(?:macroeconomics|monetary policy|fiscal policy|inflation|central banks|recessions|business cycles)\b/, 'Economics', 'Macroeconomics'],
  [/\b(?:microeconomics|game theory|supply and demand|monopolies|price theory)\b/, 'Economics', 'Microeconomics'],
  [/\b(?:economic development|developing countries|poverty|income distribution|inequality)\b/, 'Economics', 'Development'],
  [/\b(?:behavioral economics|behavioural economics|economics -- psychological aspects)\b/, 'Economics', 'Behavioral economics'],
  [/\b(?:economic history|capitalism|socialism)\b/, 'Economics', 'Economic history'],
  [/\b(?:international trade|free trade|tariffs|globalization)\b/, 'Economics', 'Trade and policy'],
  [/\b(?:economics|economists)\b/, 'Economics', ''],

  [/\b(?:startups|new business enterprises|entrepreneurship|venture capital)\b/, 'Business', 'Startups'],
  [/\b(?:marketing|advertising|branding|sales|public relations|consumer behavior)\b/, 'Business', 'Marketing'],
  [/\b(?:strategic planning|business strategy|competition|industrial management|competitive advantage)\b/, 'Business', 'Strategy'],
  [/\b(?:operations management|supply chain|production management|manufacturing|logistics)\b/, 'Business', 'Operations'],
  [/\b(?:negotiation in business|negotiation)\b/, 'Business', 'Negotiation'],
  [/\b(?:leadership|executive ability|chief executive officers)\b/, 'Business', 'Leadership'],
  [/\b(?:management|business|industrial organization|organizational behavior|personnel management)\b/, 'Business', 'Management'],

  [/\b(?:stoics|stoicism)\b/, 'Philosophy', 'Stoicism'],
  [/\b(?:ethics|moral philosophy|virtue|conduct of life -- philosophy)\b/, 'Philosophy', 'Ethics'],
  [/\b(?:existentialism|absurd|nihilism)\b/, 'Philosophy', 'Existentialism'],
  [/\b(?:epistemology|knowledge, theory of|philosophy of science)\b/, 'Philosophy', 'Epistemology'],
  [/\b(?:metaphysics|ontology|phenomenology|philosophy of mind|free will)\b/, 'Philosophy', 'Metaphysics'],
  [/\b(?:logic|philosophy of language)\b/, 'Philosophy', 'Logic'],
  [/\b(?:political philosophy|political ethics)\b/, 'Philosophy', 'Political philosophy'],
  [/\b(?:philosophy, asian|philosophy, indic|philosophy, chinese|hindu philosophy|buddhist philosophy)\b/, 'Philosophy', 'Eastern'],
  [/\b(?:philosophy|philosophers)\b/, 'Philosophy', ''],

  [/\b(?:cognitive psychology|cognition|decision making|heuristics|thought and thinking|perception|memory)\b/, 'Psychology', 'Cognitive'],
  [/\b(?:behavioral psychology|behaviorism|persuasion|influence|habit)\b/, 'Psychology', 'Behavioral'],
  [/\b(?:psychotherapy|clinical psychology|psychiatry|mental illness|depression|anxiety|trauma|post-traumatic)\b/, 'Psychology', 'Clinical and therapy'],
  [/\b(?:psychoanalysis|unconscious|dreams|archetype)\b/, 'Psychology', 'Psychoanalysis'],
  [/\b(?:social psychology|personality|interpersonal relations|emotional intelligence|introversion)\b/, 'Psychology', 'Social'],
  [/\b(?:neuropsychology|neurosciences|brain)\b/, 'Psychology', 'Neuroscience'],
  [/\b(?:psychology|psychologists)\b/, 'Psychology', ''],

  [/\b(?:habit|habits|self-discipline)\b/, 'Self-help', 'Habits'],
  [/\b(?:time management|productivity|procrastination|attention)\b/, 'Self-help', 'Productivity'],
  [/\b(?:public speaking|interpersonal communication|assertiveness|charisma)\b/, 'Self-help', 'Communication'],
  [/\b(?:mindfulness|meditation|minimalism|stress management)\b/, 'Self-help', 'Mindfulness'],
  [/\b(?:self-help|self-actualization|personal growth|success|motivation|conduct of life)\b/, 'Self-help', 'Career and life'],

  [/\b(?:physics|quantum theory|quantum mechanics|relativity|thermodynamics|electromagnetism|particles)\b/, 'Science', 'Physics'],
  [/\b(?:astronomy|astrophysics|cosmology|black holes|galaxies|planets|solar system)\b/, 'Science', 'Astronomy'],
  [/\b(?:chemistry|organic chemistry|biochemistry|molecules|atoms)\b/, 'Science', 'Chemistry'],
  [/\b(?:evolution|natural selection|darwin)\b/, 'Science', 'Evolution'],
  [/\b(?:geology|earth sciences|paleontology|fossils|meteorology|plate tectonics)\b/, 'Science', 'Earth science'],
  [/\b(?:biology|genetics|molecular biology|microbiology|cells|dna)\b/, 'Science', 'Biology'],
  [/\b(?:science|popular science|scientific)\b/, 'Science', ''],

  [/\b(?:oncology|cancer|tumors|leukemia)\b/, 'Medicine', 'Oncology'],
  [/\b(?:cardiology|heart|cardiovascular|hypertension)\b/, 'Medicine', 'Cardiology'],
  [/\b(?:pharmacology|drugs|antibiotics|vaccines)\b/, 'Medicine', 'Pharmacology'],
  [/\b(?:anatomy|human physiology|pathology)\b/, 'Medicine', 'Anatomy and physiology'],
  [/\b(?:epidemiology|public health|infectious diseases|epidemics)\b/, 'Medicine', 'Public health'],
  [/\b(?:medicine|surgery|physicians|clinical medicine|medical|hospitals|diseases)\b/, 'Medicine', 'Clinical'],

  [/\b(?:nutrition|diet|diets|weight loss|fasting|vegetarian|food habits)\b/, 'Health and fitness', 'Nutrition'],
  [/\b(?:physical fitness|exercise|weight training|bodybuilding|strength training|calisthenics)\b/, 'Health and fitness', 'Exercise and training'],
  [/\b(?:sleep|insomnia|circadian)\b/, 'Health and fitness', 'Sleep'],
  [/\b(?:longevity|aging|anti-aging)\b/, 'Health and fitness', 'Longevity'],
  [/\b(?:yoga|pilates|stretching)\b/, 'Health and fitness', 'Yoga and mobility'],
  [/\b(?:health|wellness|self-care)\b/, 'Health and fitness', ''],

  [/\b(?:artificial intelligence|machine learning|deep learning|neural networks|natural language processing|computer vision)\b/, 'Programming and AI', 'AI and ML'],
  [/\b(?:databases|distributed systems|operating systems|linux|unix|compilers|computer architecture|sql)\b/, 'Programming and AI', 'Systems and databases'],
  [/\b(?:algorithms|data structures|computational complexity)\b/, 'Programming and AI', 'Algorithms'],
  [/\b(?:software engineering|software architecture|computer software -- development|refactoring|agile)\b/, 'Programming and AI', 'Software engineering'],
  [/\b(?:python|javascript|rust|java|c\+\+|programming languages)\b/, 'Programming and AI', 'Languages'],
  [/\b(?:web development|web site development|mobile apps|android|ios)\b/, 'Programming and AI', 'Web and mobile'],
  [/\b(?:computer programming|computer science|computers|programming)\b/, 'Programming and AI', ''],

  [/\b(?:semiconductors|microprocessors|integrated circuits|computer hardware|silicon valley)\b/, 'Technology', 'Hardware and chips'],
  [/\b(?:computer security|cybersecurity|cryptography|data encryption|hackers)\b/, 'Technology', 'Cybersecurity'],
  [/\b(?:telecommunication|telecommunications|wireless|5g|computer networks)\b/, 'Technology', 'Telecom and networks'],
  [/\b(?:internet|world wide web|social media|information society|information technology)\b/, 'Technology', 'Internet and media'],
  [/\b(?:technology|inventions|technological innovations)\b/, 'Technology', ''],

  [/\b(?:electrical engineering|electric circuits|electronics|signal processing)\b/, 'Engineering', 'Electrical'],
  [/\b(?:mechanical engineering|mechanics|machine design|thermodynamics|fluid mechanics)\b/, 'Engineering', 'Mechanical'],
  [/\b(?:civil engineering|structural engineering|bridges|buildings|concrete)\b/, 'Engineering', 'Civil'],
  [/\b(?:aerospace engineering|aeronautics|astronautics|aerodynamics|rockets)\b/, 'Engineering', 'Aerospace'],
  [/\b(?:chemical engineering|chemical processes)\b/, 'Engineering', 'Chemical'],
  [/\b(?:robotics|automatic control|control theory|mechatronics)\b/, 'Engineering', 'Control and robotics'],
  [/\b(?:engineering|materials science)\b/, 'Engineering', ''],

  [/\b(?:calculus|mathematical analysis|differential equations|real analysis|complex analysis)\b/, 'Maths', 'Calculus and analysis'],
  [/\b(?:algebra|linear algebra|abstract algebra|matrices|group theory)\b/, 'Maths', 'Algebra'],
  [/\b(?:probabilities|probability|statistics|mathematical statistics|stochastic)\b/, 'Maths', 'Probability and statistics'],
  [/\b(?:geometry|topology|trigonometry|manifolds)\b/, 'Maths', 'Geometry and topology'],
  [/\b(?:number theory|prime numbers|combinatorics|graph theory)\b/, 'Maths', 'Number theory'],
  [/\b(?:mathematical logic|set theory|foundations of mathematics)\b/, 'Maths', 'Logic and foundations'],
  [/\b(?:mathematics|mathematicians)\b/, 'Maths', ''],

  [/\b(?:autobiography|autobiographies|memoir|memoirs|diaries|personal narratives)\b/, 'Biography', 'Memoir'],
  [/\b(?:biography|biographies)\b/, 'Biography', ''],

  [/\b(?:india -- history|indian history|mughal|british raj)\b/, 'History', 'Indian history'],
  [/\b(?:ancient history|history, ancient|rome -- history|greece -- history|egypt -- history|antiquity)\b/, 'History', 'Ancient'],
  [/\b(?:middle ages|medieval|renaissance|crusades|byzantine)\b/, 'History', 'Medieval'],
  [/\b(?:military history|world war|warfare|battles|war -- history)\b/, 'History', 'Military'],
  [/\b(?:world history|civilization|human evolution -- history)\b/, 'History', 'World history'],
  [/\b(?:modern history|history, modern|cold war|revolutions|20th century|19th century)\b/, 'History', 'Modern'],
  [/\b(?:history|archaeology)\b/, 'History', ''],

  [/\b(?:constitutional law|constitutions)\b/, 'Law', 'Constitutional law'],
  [/\b(?:criminal law|criminal justice|crime and criminals -- law)\b/, 'Law', 'Criminal law'],
  [/\b(?:corporation law|commercial law|contracts|tax law|intellectual property|patent)\b/, 'Law', 'Corporate and tax law'],
  [/\b(?:jurisprudence|law -- philosophy|legal theory)\b/, 'Law', 'Jurisprudence'],
  [/\b(?:international law|human rights)\b/, 'Law', 'International law'],
  [/\b(?:law|courts|judges|lawyers|legal)\b/, 'Law', ''],

  [/\b(?:geopolitics|international relations|diplomacy|foreign relations|world politics)\b/, 'Politics', 'Geopolitics'],
  [/\b(?:india -- politics|indian polity)\b/, 'Politics', 'Indian polity'],
  [/\b(?:elections|democracy|voting|political parties)\b/, 'Politics', 'Elections and democracy'],
  [/\b(?:public policy|public administration|government)\b/, 'Politics', 'Public policy'],
  [/\b(?:political science|politics|political theory|ideology|authoritarianism)\b/, 'Politics', 'Political theory'],

  [/\b(?:mythology|myths|legends|folklore)\b/, 'Religion', 'Mythology'],
  [/\b(?:hinduism|vedanta|bhagavadgita|upanishads|vedas)\b/, 'Religion', 'Hinduism'],
  [/\b(?:buddhism|zen buddhism|meditation -- buddhism)\b/, 'Religion', 'Buddhism'],
  [/\b(?:christianity|bible|theology|catholic|jesus christ)\b/, 'Religion', 'Christianity'],
  [/\b(?:islam|koran|quran|sufism)\b/, 'Religion', 'Islam'],
  [/\b(?:spirituality|spiritual life|mysticism)\b/, 'Religion', 'Spirituality'],
  [/\b(?:religion|religions)\b/, 'Religion', 'Comparative'],

  [/\b(?:manga|manhwa)\b/, 'Comics', 'Manga'],
  [/\b(?:superheroes|superhero)\b/, 'Comics', 'Superheroes'],
  [/\b(?:graphic novels|comic books|comics|cartoons and comics)\b/, 'Comics', 'Graphic novels'],

  [/\b(?:poetry|poems|poets|sonnets|verse|haiku)\b/, 'Poetry', ''],

  [/\b(?:picture books|stories in rhyme|bedtime)\b/, 'Children', 'Picture books'],
  [/\b(?:fairy tales|fables|folktales)\b/, 'Children', 'Fairy tales'],
  [/\b(?:young adult fiction|young adult|juvenile fiction -- young adult)\b/, 'Children', 'Young adult'],
  [/\b(?:video games|computer games|gaming|minecraft|board games|puzzles|crosswords|hobbies|crafts)\b/, 'Games and hobbies', null],
  [/\b(?:children's|childrens|juvenile fiction|juvenile literature|middle grade)\b/, 'Children', 'Middle grade'],

  [/\b(?:science fiction|sci-fi|dystopias|cyberpunk|space opera)\b/, 'Fiction', 'Sci-fi'],
  [/\b(?:fantasy fiction|fantasy|magic -- fiction|wizards|dragons)\b/, 'Fiction', 'Fantasy'],
  [/\b(?:mystery|detective|thrillers|suspense|crime fiction|murder -- fiction)\b/, 'Fiction', 'Mystery and thriller'],
  [/\b(?:historical fiction)\b/, 'Fiction', 'Historical'],
  [/\b(?:romance|love stories)\b/, 'Fiction', 'Romance'],
  [/\b(?:short stories|novellas)\b/, 'Fiction', 'Short stories'],
  [/\b(?:classics|classic literature)\b/, 'Fiction', 'Classics'],
  [/\b(?:fiction|novels|literary fiction)\b/, 'Fiction', ''],

  [/\b(?:design|industrial design|graphic design|user experience|typography|human-computer interaction)\b/, 'Art and design', 'Design and UX'],
  [/\b(?:architecture|architects|buildings -- design|interior decoration)\b/, 'Art and design', 'Architecture'],
  [/\b(?:photography|photographers|cameras)\b/, 'Art and design', 'Photography'],
  [/\b(?:drawing|painting|watercolor|sculpture|calligraphy)\b/, 'Art and design', 'Drawing and painting'],
  [/\b(?:art|art history|artists|aesthetics|modern art)\b/, 'Art and design', 'Art history'],

  [/\b(?:music theory|harmony|composition \(music\)|counterpoint)\b/, 'Music', 'Music theory'],
  [/\b(?:classical music|symphonies|opera|orchestra)\b/, 'Music', 'Classical'],
  [/\b(?:guitar|piano|violin|musical instruments)\b/, 'Music', 'Instruments'],
  [/\b(?:music|musicians|composers|jazz|rock music)\b/, 'Music', 'History and biography'],

  [/\b(?:guidebooks|travel -- guidebooks)\b/, 'Travel', 'Guides'],
  [/\b(?:mountaineering|adventure and adventurers|voyages and travels|expeditions)\b/, 'Travel', 'Adventure'],
  [/\b(?:travel|description and travel|travelers)\b/, 'Travel', 'Travelogues'],

  [/\b(?:baking|bread|pastry|desserts|cakes)\b/, 'Cooking', 'Baking'],
  [/\b(?:food -- science|molecular gastronomy|fermentation)\b/, 'Cooking', 'Food science'],
  [/\b(?:cooking, indian|cooking, french|cooking, italian|cooking, japanese|cooking, chinese|cooking, thai)\b/, 'Cooking', 'Regional cuisine'],
  [/\b(?:cooking|cookbooks|recipes|gastronomy|food)\b/, 'Cooking', 'Recipes'],

  [/\b(?:wildlife|animals|birds|ornithology|zoology|insects|mammals)\b/, 'Nature', 'Wildlife'],
  [/\b(?:ecology|climate change|conservation|environmentalism|global warming|biodiversity)\b/, 'Nature', 'Ecology and climate'],
  [/\b(?:botany|trees|plants|gardening|forests|fungi|horticulture)\b/, 'Nature', 'Botany and gardening'],
  [/\b(?:oceans|marine biology|mountains|wilderness|national parks)\b/, 'Nature', 'Oceans and mountains'],
  [/\b(?:nature|natural history)\b/, 'Nature', ''],

  [/\b(?:cricket)\b/, 'Sports', 'Cricket'],
  [/\b(?:soccer|football)\b/, 'Sports', 'Football'],
  [/\b(?:running|marathons|cycling|swimming|athletics)\b/, 'Sports', 'Running and endurance'],
  [/\b(?:chess)\b/, 'Sports', 'Chess'],
  [/\b(?:sports|athletes|tennis|basketball|baseball|golf|olympics|boxing)\b/, 'Sports', ''],

  [/\b(?:parenting|child rearing|child development|infants|pregnancy|motherhood|fatherhood)\b/, 'Parenting and relationships', 'Parenting'],
  [/\b(?:marriage|couples|dating|interpersonal relations -- couples|divorce)\b/, 'Parenting and relationships', 'Marriage and couples'],
  [/\b(?:family|families)\b/, 'Parenting and relationships', 'Family'],

  [/\b(?:study guides|examinations|test-taking|sat|gre|gmat|civil service)\b/, 'Education and exams', 'Study skills'],
  [/\b(?:education|teaching|pedagogy|schools|universities|learning)\b/, 'Education and exams', 'Pedagogy'],

  [/\b(?:authorship|creative writing|writing|screenwriting|journalism|copywriting)\b/, 'Language and writing', 'Writing craft'],
  [/\b(?:english language -- grammar|english language -- rhetoric|english language -- usage|style|punctuation)\b/, 'Language and writing', 'Grammar and style'],
  [/\b(?:linguistics|etymology|semantics|phonetics)\b/, 'Language and writing', 'Linguistics'],
  [/\b(?:language and languages -- study|foreign language|vocabulary|dictionaries)\b/, 'Language and writing', 'Language learning']
];

/** Maps an array of untrusted subject strings strictly to our fixed SHELVES/TOPICS. */
export function mapSubjects(subjects, knownShelf = null) {
  const list = Array.isArray(subjects) ? subjects : (subjects ? [String(subjects)] : []);
  if (!list.length) return { shelf: knownShelf || null, topic: null };

  const shelfVotes = new Map();
  const topicVotes = new Map();
  const allowShelves = knownShelf === 'Politics and law' ? new Set(['Politics', 'Law']) : knownShelf ? new Set([knownShelf]) : null;

  for (const raw of list.slice(0, 40)) {
    const s = String(raw || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!s || s.length > 120) continue;
    for (const [re, shelf, topic] of SUBJECT_RULES) {
      if (!re.test(s)) continue;
      if (allowShelves && !allowShelves.has(shelf)) continue;
      shelfVotes.set(shelf, (shelfVotes.get(shelf) || 0) + 1);
      if (topic) {
        const k = shelf + '|' + topic;
        topicVotes.set(k, (topicVotes.get(k) || 0) + 1);
      }
      break;
    }
  }

  let bestShelf = knownShelf || null;
  if (!knownShelf) {
    let bestN = 0, secondN = 0;
    for (const [sh, n] of shelfVotes) {
      if (n > bestN) { secondN = bestN; bestN = n; bestShelf = sh; }
      else if (n > secondN) secondN = n;
    }
    if (!bestShelf || bestN < 1) return { shelf: null, topic: null };
    if (secondN > 0 && bestN === secondN && bestN === 1) return { shelf: null, topic: null };
  }

  let bestTopic = null, bestTN = 0;
  for (const [k, n] of topicVotes) {
    const [sh, tp] = k.split('|');
    if (allowShelves ? !allowShelves.has(sh) : sh !== bestShelf) continue;
    if (n > bestTN) { bestTN = n; bestTopic = tp; }
  }
  return { shelf: bestShelf, topic: bestTopic };
}

function pickTopic(shelfIdx, topicScores, topicDistinct, topicStrong) {
  const names = TOPICS[SHELVES[shelfIdx]];
  if (!names || !names.length) return null;
  const arr = topicScores[shelfIdx];
  if (!arr) return null;
  let best = 0, bestSc = 0, secondSc = 0;
  for (let t = 1; t <= names.length; t++) {
    const sc = arr[t];
    if (sc > bestSc) { secondSc = bestSc; bestSc = sc; best = t; }
    else if (sc > secondSc) secondSc = sc;
  }
  if (!best || bestSc < 3.5) return null;
  const strong = topicStrong[shelfIdx]?.[best] || 0;
  const dist = topicDistinct[shelfIdx]?.[best] || 0;
  if (!strong && dist < 2) return null;
  if (secondSc > 0 && bestSc < secondSc * 1.2) return null;
  return names[best - 1];
}

/**
 * Full classifier: returns { kind, shelf, field, topic }.
 * - book / article: shelf in BOOK_SHELVES (or null), field: null, topic in TOPICS[shelf] (or null)
 * - paper: shelf: 'Research papers', field in PAPER_FIELDS (or null), topic in PAPER_TOPICS[field] (or null)
 * - document: shelf in DOC_TYPES (or null), field: null, topic: null
 */
export function classify({ title, author, folder, subjects, text, article, pages, epub, slides, twoCol, knownKind, knownShelf, knownField } = {}) {
  const rawTitle = String(title || '');
  const rawAuthor = String(author || '');
  const rawText = String(text || '').slice(0, 12000);
  const isArticle = Boolean(article);

  // 1. Decide kind (respecting knownKind if owner set it by hand)
  let kind, docType = null;
  if (isArticle) {
    kind = 'article';
  } else if (knownKind) {
    kind = knownKind;
    if (kind === 'document' && !knownShelf) {
      docType = classifyKind({ title: rawTitle, author: rawAuthor, folder, text: rawText, article: false, pages, epub, slides, twoCol }).docType;
    }
  } else {
    const kRes = classifyKind({ title: rawTitle, author: rawAuthor, folder, text: rawText, article: false, pages, epub, slides, twoCol });
    kind = kRes.kind;
    docType = kRes.docType;
  }

  // 2. Papers -> field + paper topic (and shelf = 'Research papers' for old-device compat)
  if (kind === 'paper') {
    const pf = classifyPaperField(rawTitle, rawText, subjects);
    const field = knownField || pf.field;
    let topic = pf.topic;
    if (knownField && pf.field !== knownField) topic = null;
    return { kind: 'paper', shelf: 'Research papers', field, topic };
  }

  // 3. Documents -> docType as shelf
  if (kind === 'document') {
    return { kind: 'document', shelf: knownShelf || docType || null, field: null, topic: null };
  }

  // 4. Books & Articles -> book shelf + topic
  const numShelves = SHELVES.length;
  const scores = new Float64Array(numShelves);
  const titleHits = new Float64Array(numShelves);
  const textDistinct = new Uint16Array(numShelves);
  const topicScores = new Array(numShelves);
  const topicDistinct = new Array(numShelves);
  const topicStrong = new Array(numShelves);

  const addTopic = (s, t, val, isStrong = false, isDist = true) => {
    if (!t) return;
    let sc = topicScores[s];
    if (!sc) {
      const n = (TOPICS[SHELVES[s]]?.length || 0) + 1;
      sc = topicScores[s] = new Float64Array(n);
      topicDistinct[s] = new Uint16Array(n);
      topicStrong[s] = new Uint8Array(n);
    }
    sc[t] += val;
    if (isDist) topicDistinct[s][t]++;
    if (isStrong) topicStrong[s][t] = 1;
  };

  // Folder evidence
  const fInfo = folderShelf(folder, isArticle);
  if (fInfo.exact >= 0 && fInfo.exact !== RP) {
    scores[fInfo.exact] += 8.0;
    if (fInfo.topic) addTopic(fInfo.exact, fInfo.topic, 8.0, true, true);
  } else if (fInfo.toks.length) {
    const seen = new Set();
    scanTokens(fInfo.toks, TERM_MAP, FIRST_TERM, MAX_N, (hits) => {
      for (const [s, t, w, id] of hits) {
        if (s === RP || seen.has(id)) continue;
        seen.add(id);
        if (t === 0) scores[s] += w * 2.5;
        else { scores[s] += w * 1.2; addTopic(s, t, w * 2.5, true, true); }
      }
    });
  }

  // Subjects metadata evidence
  if (subjects && (Array.isArray(subjects) ? subjects.length : String(subjects).trim())) {
    const mapped = mapSubjects(subjects, knownShelf || null);
    if (mapped.shelf && IDX[mapped.shelf] !== undefined && IDX[mapped.shelf] !== RP) {
      const si = IDX[mapped.shelf];
      scores[si] += 7.0;
      titleHits[si] += 5.0;
      if (mapped.topic) {
        const ti = TOPIC_IDX[si].get(mapped.topic) || 0;
        if (ti) addTopic(si, ti, 7.0, true, true);
      }
    }
  }

  // Author metadata evidence
  let knownName = false;
  if (rawAuthor) {
    const authToks = tokenize(rawAuthor, false);
    if (authToks.length) {
      const seenA = new Set();
      scanTokens(authToks, AUTHOR_MAP, FIRST_AUTH, MAX_AUTH_N, (hits) => {
        for (const [s, t, id] of hits) {
          if (seenA.has(id)) continue;
          seenA.add(id);
          knownName = true;
          titleHits[s] += 10.5;
          if (t) addTopic(s, t, 8.0, true, true);
        }
      });
    }
  }

  // Title evidence
  const titleToks = tokenize(rawTitle, true);
  if (titleToks.length) {
    const seenT = new Set();
    let histWordBoost = 0;
    scanTokens(titleToks, TERM_MAP, FIRST_TERM, MAX_N, (hits, key) => {
      for (const [s, t, w, id] of hits) {
        if (s === RP || seenT.has(id)) continue;
        seenT.add(id);
        if (t === 0) {
          const add = w * 3.5;
          titleHits[s] += add;
          if (s === HIS && (key === 'history' || key === 'historical')) histWordBoost += add;
        } else {
          addTopic(s, t, w * 3.0, true, true);
          titleHits[s] += w * 1.2;
        }
      }
    });
    const seenA = new Set();
    scanAuthors(titleToks, (hits) => {
      for (const [s, t, id] of hits) {
        if (seenA.has(id)) continue;
        seenA.add(id);
        knownName = true;
        titleHits[s] += 10.0;
        if (t) addTopic(s, t, 8.5, true, true);
      }
    });
    const exact = knownName ? undefined : exactHit(rawTitle, rawAuthor);
    if (exact) {
      titleHits[exact[0]] += exact[2];
      if (exact[1]) addTopic(exact[0], exact[1], 8.0, true, true);
    }
    if (histWordBoost > 0 && RE_HIST_OF.test(titleToks.join(' '))) {
      let otherMax = 0;
      for (let i = 0; i < numShelves; i++) if (i !== HIS && i !== RP && titleHits[i] > otherMax) otherMax = titleHits[i];
      if (otherMax >= 7.0) titleHits[HIS] = Math.max(0, titleHits[HIS] - histWordBoost * 0.85);
    }
    for (let i = 0; i < numShelves; i++) scores[i] += titleHits[i];
  }

  // Text evidence (single pass for both shelves and topics)
  if (rawText) {
    const textToks = tokenize(rawText, false);
    const wordCount = textToks.length;
    if (wordCount > 0) {
      const counts = new Map();
      const rawScores = new Float64Array(numShelves);
      const decay = [1.0, 0.35, 0.15];
      const lenFactor = 1 / Math.sqrt(Math.max(1, wordCount / 250));
      scanTokens(textToks, TERM_MAP, FIRST_TERM, MAX_N, (hits) => {
        for (const [s, t, w, id] of hits) {
          if (s === RP) continue;
          const c = counts.get(id) || 0;
          if (c >= 3) continue;
          counts.set(id, c + 1);
          const d = w * decay[c];
          if (t === 0) {
            if (c === 0) textDistinct[s]++;
            rawScores[s] += d;
          } else {
            addTopic(s, t, d * lenFactor * 1.35, false, c === 0);
          }
        }
      });
      for (let i = 0; i < numShelves; i++) scores[i] += rawScores[i] * lenFactor;

      const headToks = tokenize(rawText.slice(0, 1500), false);
      if (headToks.length) {
        const seenHA = new Set();
        scanTokens(headToks, AUTHOR_MAP, FIRST_AUTH, MAX_AUTH_N, (hits) => {
          for (const [s, t, id] of hits) {
            if (seenHA.has(id)) continue;
            seenHA.add(id);
            scores[s] += 4.5;
            textDistinct[s]++;
            if (t) addTopic(s, t, 4.5, true, true);
          }
        });
      }

      const quotes = (rawText.match(RE_QUOTE) || []).length;
      const attrs = (rawText.match(RE_DIALOG_ATTR) || []).length;
      const lits = (rawText.match(RE_LIT_ACTION) || []).length;
      if (quotes >= 3 && (isArticle ? lits >= 2 : (attrs >= 2 || lits >= 2))) {
        const ficBoost = Math.min(9.0, 3.5 + Math.min(quotes, 8) * 0.4 + Math.min(attrs + lits, 6) * 0.45);
        scores[FIC] += ficBoost;
        textDistinct[FIC] += 2;
      }
    }
  }

  // Known shelf mode: never change shelf, only find topic for it
  if (knownShelf) {
    if (knownShelf === 'Politics and law') {
      const pTop = pickTopic(IDX.Politics, topicScores, topicDistinct, topicStrong);
      const lTop = pickTopic(IDX.Law, topicScores, topicDistinct, topicStrong);
      const tp = scores[IDX.Law] > scores[IDX.Politics] ? (lTop || pTop) : (pTop || lTop);
      return { kind, shelf: knownShelf, field: null, topic: tp };
    }
    const ki = IDX[knownShelf];
    if (ki === undefined || ki === RP) return { kind, shelf: knownShelf, field: null, topic: null };
    return { kind, shelf: knownShelf, field: null, topic: pickTopic(ki, topicScores, topicDistinct, topicStrong) };
  }

  let best = -1, bestScore = 0, secondScore = 0;
  for (let i = 0; i < numShelves; i++) {
    if (i === RP) continue;
    const sc = scores[i];
    if (sc > bestScore) { secondScore = bestScore; bestScore = sc; best = i; }
    else if (sc > secondScore) secondScore = sc;
  }

  if (best < 0 || bestScore < 5.5) return { kind, shelf: null, field: null, topic: null };
  if (titleHits[best] === 0 && fInfo.exact !== best && textDistinct[best] < 2) return { kind, shelf: null, field: null, topic: null };
  if (secondScore > 0 && (bestScore < secondScore * 1.3 || bestScore - secondScore < 1.8)) {
    if (!(titleHits[best] >= 7.0 && bestScore >= secondScore * 1.15)) return { kind, shelf: null, field: null, topic: null };
  }
  return { kind, shelf: SHELVES[best], field: null, topic: pickTopic(best, topicScores, topicDistinct, topicStrong) };
}

export function shelfFor(input = {}) {
  const res = classify(input);
  return res.kind === 'document' ? null : res.shelf;
}

/* ---------- Optional idle Open Library subject lookup (books only) ---------- */

const MISS_KEY = 'ns-sort-miss';
const MISS_TTL = 30 * 864e5;
const NOT_BOOK = /\b(annual\s+report|quarterly\s+results|earnings\s+call|balance\s+sheet|income\s+statement|cash\s+flow\s+statement|bank\s+statement|account\s+statement|contract\s+note|tax\s+invoice|invoice|receipt|electricity\s+bill|water\s+bill|gas\s+bill|broadband\s+bill|mobile\s+bill|phone\s+bill|utility\s+bill|boarding\s+pass|e-?ticket|train\s+ticket|flight\s+ticket|payslip|salary\s+slip|form\s+16|itr|working\s+paper|arxiv|preprint|doi:|10\.\d{4,9}\/)\b/i;

function readMisses() {
  try { return JSON.parse(localStorage.getItem(MISS_KEY) || '{}'); } catch { return {}; }
}
function saveMisses(m) {
  const now = Date.now();
  for (const k of Object.keys(m)) if (now - (m[k] || 0) > MISS_TTL) delete m[k];
  const ks = Object.keys(m);
  while (ks.length > 500) delete m[ks.shift()];
  try { localStorage.setItem(MISS_KEY, JSON.stringify(m)); } catch { /* ignore */ }
}
export function isMissed(id) {
  if (!id) return false;
  const at = readMisses()[id];
  return !!(at && Date.now() - at < MISS_TTL);
}
export function recordMiss(id) {
  if (!id) return;
  const m = readMisses();
  m[id] = Date.now();
  saveMisses(m);
}

const STOP = /^(the|and|for|with|from|that|this|into|over|book|edition|press|new|vol|part|of|in|on|to|a|an|by)$/;
const sigWords = (s) => new Set((normalize(s, true).match(/[a-z0-9]{2,}/g) || []).filter((w) => !STOP.test(w)));

function docAgrees(doc, bookTitle, bookAuthor, text) {
  if (!doc?.title) return false;
  const dt = [...sigWords(doc.title)];
  const bt = sigWords(bookTitle);
  if (!dt.length || !bt.size) return false;
  const tHits = dt.filter((w) => bt.has(w)).length;
  const titleOk = tHits >= Math.min(2, dt.length) && tHits / dt.length >= 0.5;
  if (!titleOk) return false;

  const docAuthors = Array.isArray(doc.author_name) ? doc.author_name : [];
  if (!docAuthors.length) return false;
  const authorHay = sigWords(`${bookAuthor || ''} ${bookTitle || ''} ${(text || '').slice(0, 2000)}`);
  for (const a of docAuthors) {
    const aw = [...sigWords(a)];
    if (!aw.length) continue;
    const last = aw[aw.length - 1];
    if (last.length >= 3 && authorHay.has(last)) return true;
  }
  return false;
}

export function canLookupOnline(book, text = '') {
  if (!book || book.web || book.kind === 'paper' || book.kind === 'document' || book.shelf === 'Research papers') return false;
  const title = String(book.title || '');
  if (!title.trim() || title.trim().length < 3) return false;
  if (RE_UTIL_DOC.test(title) || NOT_BOOK.test(title)) return false;
  if (text && NOT_BOOK.test(text.slice(0, 2000))) return false;
  return true;
}

export async function lookupOnline(book, { id, author = '', text = '', lookupOn, fetchFn } = {}) {
  if (!canLookupOnline(book, text)) return { status: 'skip' };
  if (lookupOn && !lookupOn()) return { status: 'skip' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { status: 'offline' };
  if (id && isMissed(id)) return { status: 'skip' };

  let qTitle = String(book.title || '').replace(EXT_RE, '').trim();
  let qAuthor = String(author || '').trim();
  if (!qAuthor && /\s[-–—]\s/.test(qTitle)) {
    const parts = qTitle.split(/\s[-–—]\s/);
    if (parts.length === 2 && parts[1].split(/\s+/).length <= 5) {
      qTitle = parts[0].trim();
      qAuthor = parts[1].trim();
    }
  }
  if (!qTitle) return { status: 'skip' };

  const params = new URLSearchParams({ title: qTitle, fields: 'title,author_name,subject', limit: '5' });
  if (qAuthor) params.set('author', qAuthor);
  const url = `https://openlibrary.org/search.json?${params}`;
  const doFetch = fetchFn || fetch;

  let res;
  try {
    res = await doFetch('/_web?u=' + encodeURIComponent(url) + '&max=200000');
  } catch {
    return { status: 'offline' };
  }
  if (!res) return { status: 'offline' };
  const xErr = res.headers?.get?.('X-Err') || '';
  if (xErr === 'web' || res.status === 0 || res.status >= 500 || res.status === 429) {
    return { status: 'offline' };
  }
  if (!res.ok) {
    if (id) recordMiss(id);
    return { status: 'miss' };
  }
  let data;
  try {
    data = await res.json();
  } catch {
    return { status: 'offline' };
  }

  const docs = Array.isArray(data?.docs) ? data.docs : [];
  const wantTitle = qTitle, wantAuthor = qAuthor;
  const ranked = docs
    .filter((d) => d?.title && matchScore({ title: wantTitle, author: wantAuthor }, { title: d.title, author: d.author_name }) > 0)
    .sort((a, b) => matchScore({ title: wantTitle, author: wantAuthor }, { title: b.title, author: b.author_name }) - matchScore({ title: wantTitle, author: wantAuthor }, { title: a.title, author: a.author_name }));
  for (const doc of ranked) {
    if (!docAgrees(doc, book.title, qAuthor, text)) continue;
    const mapped = mapSubjects(doc.subject, book.shelf || null);
    const gotNewShelf = !book.shelf && mapped.shelf;
    const gotNewTopic = !book.topic && mapped.topic;
    if (gotNewShelf || gotNewTopic) {
      return { status: 'ok', shelf: book.shelf || mapped.shelf, topic: book.topic || mapped.topic };
    }
  }

  // Fallback to Google Books public metadata (great global & Indian coverage for books missing from Open Library)
  let gRes;
  try {
    const gbQ = qAuthor ? `intitle:${qTitle} inauthor:${qAuthor}` : `intitle:${qTitle}`;
    const gbUrl = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(gbQ)}&maxResults=3&printType=books`;
    gRes = await doFetch('/_web?u=' + encodeURIComponent(gbUrl) + '&max=200000');
  } catch {
    return { status: 'offline' };
  }
  if (!gRes) return { status: 'offline' };
  const gErr = gRes.headers?.get?.('X-Err') || '';
  if (gErr === 'web' || gRes.status === 0 || gRes.status >= 500 || gRes.status === 429) {
    return { status: 'offline' };
  }
  if (gRes.ok) {
    const gData = await gRes.json().catch(() => null);
    if (!gData) return { status: 'offline' };
    const items = Array.isArray(gData.items) ? gData.items : [];
    for (const it of items) {
      const vi = it?.volumeInfo;
      if (!vi?.title) continue;
      const asDoc = { title: vi.title, author_name: Array.isArray(vi.authors) ? vi.authors : [] };
      const scoreOk = matchScore({ title: wantTitle, author: wantAuthor }, { title: vi.title, author: asDoc.author_name }) > 0;
      if (!scoreOk) continue;
      const titleMatch = sigWords(vi.title).size > 0 && [...sigWords(vi.title)].filter((w) => sigWords(book.title).has(w)).length >= Math.min(2, sigWords(vi.title).size);
      if (!docAgrees(asDoc, book.title, qAuthor, text) && !(!qAuthor && titleMatch)) continue;
      const cats = Array.isArray(vi.categories) ? vi.categories : [];
      let mapped = mapSubjects(cats, book.shelf || null);
      if (!mapped.shelf && (cats.length || vi.description)) {
        const cl = classify({ title: book.title, author: qAuthor || (asDoc.author_name[0] || ''), subjects: cats, text: String(vi.description || '').slice(0, 3000) });
        if (cl.shelf) mapped = { shelf: cl.shelf, topic: cl.topic };
      }
      const gotNewShelf = !book.shelf && mapped.shelf;
      const gotNewTopic = !book.topic && mapped.topic;
      if (gotNewShelf || gotNewTopic) {
        return { status: 'ok', shelf: book.shelf || mapped.shelf, topic: book.topic || mapped.topic };
      }
    }
  }

  if (id) recordMiss(id);
  return { status: 'miss' };
}
