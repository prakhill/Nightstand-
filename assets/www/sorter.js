// Offline subject shelf classifier for imported books, PDFs and articles.
export const SHELVES = [
  'Finance', 'Economics', 'Business', 'Philosophy', 'Psychology', 'Self-help',
  'Science', 'Medicine', 'Technology', 'Maths', 'History', 'Politics and law',
  'Religion', 'Fiction', 'Research papers'
];

const IDX = Object.fromEntries(SHELVES.map((s, i) => [s, i]));
const RP = IDX['Research papers'], FIC = IDX.Fiction, HIS = IDX.History;

const GENERIC_FOLDER = new Set([
  'download', 'downloads', 'document', 'documents', 'doc', 'docs', 'book', 'books',
  'ebook', 'ebooks', 'pdf', 'pdfs', 'file', 'files', 'my files', 'new folder',
  'untitled', 'untitled folder', 'desktop', 'drive', 'my drive', 'google drive',
  'icloud', 'icloud drive', 'inbox', 'reading', 'to read', 'read later', 'library',
  'nightstand', 'article', 'articles', 'saved', 'misc', 'miscellaneous', 'other',
  'others', 'temp', 'tmp', 'archive', 'stuff', 'general', 'personal', 'work',
  'study', 'notes', 'import', 'imports', 'shared', 'home', 'folder', 'backup'
]);

// Folder keywords that clearly name a shelf (key -> shelf index).
const FOLDER_MAP = new Map();
const addF = (shelf, words) => { const i = IDX[shelf]; for (const w of words) FOLDER_MAP.set(w, i); };
addF('Finance', ['finance', 'financial', 'investing', 'investment', 'investments', 'trading', 'accounting', 'valuation', 'markets', 'personal finance', 'stocks', 'options', 'derivatives', 'tax', 'taxation', 'banking']);
addF('Economics', ['economics', 'econ', 'macroeconomics', 'microeconomics', 'economy', 'econometrics']);
addF('Business', ['business', 'management', 'marketing', 'startups', 'startup', 'entrepreneurship', 'strategy', 'leadership', 'mba', 'consulting']);
addF('Philosophy', ['philosophy', 'philosophical', 'stoicism', 'ethics', 'metaphysics', 'existentialism']);
addF('Psychology', ['psychology', 'psych', 'behavioral', 'behavioural', 'psychoanalysis', 'therapy', 'mental health', 'neuroscience']);
addF('Self-help', ['self help', 'selfhelp', 'self improvement', 'productivity', 'personal development', 'personal growth', 'habits', 'mindfulness']);
addF('Science', ['science', 'sciences', 'physics', 'chemistry', 'biology', 'astronomy', 'astrophysics', 'cosmology', 'geology', 'ecology', 'evolution', 'popular science']);
addF('Medicine', ['medicine', 'medical', 'health', 'healthcare', 'clinical', 'anatomy', 'pharmacology', 'pathology', 'surgery', 'mbbs', 'doctors']);
addF('Technology', ['technology', 'tech', 'programming', 'coding', 'software', 'computer science', 'computing', 'engineering', 'ai', 'machine learning', 'cybersecurity', 'systems', 'devops', 'web dev']);
addF('Maths', ['maths', 'math', 'mathematics', 'calculus', 'algebra', 'statistics', 'probability', 'geometry', 'number theory', 'topology']);
addF('History', ['history', 'historical', 'biographies', 'biography', 'memoirs', 'memoir', 'archaeology', 'world history', 'indian history']);
addF('Politics and law', ['politics', 'law', 'legal', 'polity', 'constitution', 'constitutional', 'geopolitics', 'governance', 'public policy', 'upsc', 'civics', 'international relations']);
addF('Religion', ['religion', 'religious', 'spirituality', 'spiritual', 'theology', 'scripture', 'scriptures', 'hinduism', 'buddhism', 'islam', 'christianity', 'vedanta', 'dharma']);
addF('Fiction', ['fiction', 'novel', 'novels', 'literature', 'stories', 'short stories', 'sci fi', 'scifi', 'science fiction', 'fantasy', 'mystery', 'thriller', 'classics', 'poetry', 'drama', 'plays', 'comics', 'manga']);
addF('Research papers', ['research papers', 'research paper', 'academic papers', 'papers', 'arxiv', 'preprints', 'journal articles', 'working papers']);

// Lexicon: [shelf, strong(3), medium(2), light(1)]
// Ambiguous single words (bank, stock, interest, will, reason, cell, power, program,
// market, state, spirit, character, model, return, bond, capital) are ONLY used in phrases.
const LEX = [
  ['Finance',
    // strong (3)
    'finance|financial statement|balance sheet|income statement|cash flow statement|annual report|valuation|discounted cash flow|dcf|ebitda|ebit|wacc|capm|cagr|roce|roe|eps|peratio|pandl|fando|sandp|nifty|sensex|sebi|nse|bse|zerodha|demat|mutual fund|systematic investment plan|sip|nav|aum|nbfc|npa|gnpa|crar|net interest margin|casa|equity research|value investing|technical analysis|options trading|futures trading|black scholes|derivatives pricing|hedging|stop loss|candlestick|brokerage|contract note|bank statement|account statement|credit risk|fixed income|bond yield|sovereign bond|corporate bond|treasury bond|government bond|dividend yield|price to earnings|price to book|enterprise value|free cash flow|working capital|current assets|current liabilities|accounts receivable|accounts payable|cash and profit|capital allocation|cost of capital|capital structure|capital expenditure|capex|capital gains|income tax|gst|form 16|itr|chartered accountant|chartered financial analyst|cfa|frm|financial risk manager|ca final|ca inter|icai|ifrs|gaap|ind as|audited financial|book value|intrinsic value|margin of safety|short selling|margin call|order book|stock market|stock exchange|stock option|stock picking|common stock|bear market|bull market|capital market|money market|investment bank|investment banking|portfolio management|asset allocation|risk adjusted return|expected return|rate of return|return on equity|return on capital|compound interest|personal finance|wealth management|private equity|hedge fund|index fund|etf|ipo|fpo|qip|fii|dii|insider trading|shareholder letter|quarterly results|earnings call|financial accounting|corporate finance|quantitative finance',
    // medium (2)
    'investing|investor|trading|trader|accounting|portfolio|dividend|equity|equities|shareholder|shareholders|valuation|broker|underwriting|liquidation|solvency|insolvency|leverage|amortisation|amortization|depreciation|receivables|payables|accrual|auditor|audit|actuarial|annuity|mortgage|collateral|refinancing|securitization|volatility|arbitrage|straddle|strangle|iron condor|covered call|put option|call option|strike price|expiry|lot size|margin|bullish|bearish|breakout|drawdown|sharpe ratio|alpha|beta|benchmark|rebalancing|compounding|fiduciary|custodian|depository|ifsc|neft|rtgs|credit score|taxation|deduction|balance|ledger|profit and loss|net profit|operating profit|gross margin|net margin|revenue growth|market cap|market capitalization|midcap|smallcap|largecap|bluechip|rupee|lakh crore|basis points|bps',
    // light (1)
    'asset|assets|liability|liabilities|debt|credit|loan|lending|deposit|deposits|savings|retirement|insurance|premium|payout|yield|cashflow|earnings|profit|loss|tax|fiscal|treasury|currency|forex|commodity|gold|bullion'
  ],
  ['Economics',
    // strong (3)
    'economics|macroeconomics|microeconomics|econometrics|monetary policy|fiscal policy|central bank|reserve bank of india|rbi|federal reserve|repo rate|reverse repo|cash reserve ratio|statutory liquidity ratio|gdp|gross domestic product|gnp|inflation|deflation|stagflation|hyperinflation|balance of payments|current account deficit|fiscal deficit|exchange rate|purchasing power parity|trade theory|comparative advantage|absolute advantage|free trade|protectionism|supply and demand|price elasticity|marginal utility|diminishing returns|game theory|nash equilibrium|pareto efficiency|market failure|public goods|externality|externalities|asymmetric information|moral hazard|adverse selection|monopoly|oligopoly|monopsony|perfect competition|keynesian|monetarism|phillips curve|is lm|solow model|gini coefficient|income inequality|development economics|behavioral economics|behavioural economics|welfare economics|international trade|labor market|labour market|free market|world bank|international monetary fund|imf|world trade organization|wto|niti aayog|five year plan|industrial policy|economic growth|economic development|business cycle|recession|depression|liquidity trap|quantitative easing|open market operations|interest rate policy|taylor rule|aggregate demand|aggregate supply|human capital|economic history|political economy',
    // medium (2)
    'economist|economists|macroeconomic|microeconomic|economic|economy|economies|tariff|tariffs|subsidy|subsidies|quota|quotas|unemployment|employment|wages|productivity|consumption|savings rate|capitalism|socialism|mercantilism|neoliberalism|austerity|stimulus|devaluation|appreciation|sovereign debt|public debt|central banking|price level|consumer price index|cpi|wpi|producer price|output gap|multiplier|equilibrium|scarcity|opportunity cost|incentive|incentives|allocation|redistribution|poverty|globalization|globalisation|industrialization|urbanization|demographics|remittances|foreign direct investment|fdi',
    // light (1)
    'trade|export|exports|import|imports|output|demand|supply|sector|growth|policy|prices|pricing|wealth|income|prosperity|crisis'
  ],
  ['Business',
    // strong (3)
    'business model|business strategy|corporate strategy|competitive advantage|management|marketing|entrepreneurship|entrepreneur|startup|startups|venture capital|seed round|series a|pitch deck|product management|product manager|product market fit|go to market|customer acquisition|sales funnel|conversion rate|brand strategy|branding|market share|target market|value proposition|supply chain|operations management|human resources|organizational culture|organisational culture|change management|project management|lean startup|agile methodology|scrum|kanban|design thinking|porter five forces|swot analysis|okr|kpi|b2b|b2c|saas|unit economics|churn rate|lifetime value|growth hacking|digital marketing|content marketing|social media marketing|public relations|advertising|merchandising|franchising|e commerce|ecommerce|omnichannel|pricing strategy|negotiation|mergers and acquisitions|corporate governance|board of directors|harvard business review|case study|mckinsey|management consulting|leadership|executive|ceo|cfo|coo|cto|founder|cofounder|mba',
    // medium (2)
    'manager|managers|managerial|organization|organisation|organizational|corporate|enterprise|company|companies|firm|firms|customer|customers|client|clients|consumer|consumers|sales|selling|revenue|pipeline|prospect|onboarding|retention|competitor|competitors|competition|disruption|innovation|scalable|scalability|bootstrap|bootstrapping|incubator|accelerator|mentor|teamwork|hiring|recruiting|talent|performance review|delegation|stakeholder|stakeholders|vendor|supplier|procurement|inventory|logistics|warehousing|distribution|retail|wholesale|commercial|franchise|monetization|business plan|roadmap|quarter|quarterly',
    // light (1)
    'strategy|strategic|brand|product|service|team|culture|growth|profit|launch|pitch|deal|client|firm|office|workplace|career'
  ],
  ['Philosophy',
    // strong (3)
    'philosophy|philosophical|philosopher|philosophers|metaphysics|epistemology|ontology|ontological|ethics|ethical|moral philosophy|metaethics|normative ethics|aesthetics|phenomenology|existentialism|existentialist|stoicism|stoic|stoics|utilitarianism|deontology|deontological|consequentialism|virtue ethics|rationalism|empiricism|idealism|materialism|dualism|monism|solipsism|nihilism|absurdism|pragmatism|determinism|free will|compatibilism|dialectics|dialectical|syllogism|propositional logic|predicate logic|fallacy|categorical imperative|will to power|pure reason|practical reason|state of nature|social contract|veil of ignorance|trolley problem|ship of theseus|allegory of the cave|cogito ergo sum|qualia|philosophy of mind|philosophy of language|philosophy of science|political philosophy|continental philosophy|analytic philosophy|nyaya|vaisheshika|samkhya|charvaka|mimamsa|socratic method|scholasticism|neoplatonism|epicureanism|cynicism|skepticism|scepticism|relativism|humanism|postmodernism|structuralism|deconstruction',
    // medium (2)
    'morality|moral|immoral|virtue|virtues|vice|justice|truth|knowledge|belief|justified|proposition|premise|conclusion|deduction|induction|inference|axiomatic|paradox|dilemma|transcendental|noumenon|phenomenon|teleology|teleological|causality|essence|existence|being|nothingness|absurd|authenticity|alienation|eudaimonia|ataraxia|logos|nous|telos|aporia|hermeneutics|semiotics|epistemic|normative|subjective|objective|consciousness|intentionality|thought experiment|rationality|irrationality|wisdom|contemplation|treatise|dialogue|dialogues|meditations',
    // light (1)
    'ethics|logic|meaning|purpose|good|evil|mind|soul|nature|reality|humanity|freedom|duty|rights|justice'
  ],
  ['Psychology',
    // strong (3)
    'psychology|psychological|psychologist|psychologists|cognitive psychology|behavioral psychology|behavioural psychology|social psychology|developmental psychology|clinical psychology|abnormal psychology|evolutionary psychology|positive psychology|psychoanalysis|psychoanalytic|psychotherapy|psychotherapist|psychiatry|cognitive bias|cognitive dissonance|heuristics|confirmation bias|anchoring bias|availability heuristic|prospect theory|loss aversion|framing effect|system 1|system 2|classical conditioning|operant conditioning|pavlovian|attachment theory|defense mechanism|defence mechanism|repression|projection|sublimation|unconscious|subconscious|archetype|archetypes|collective unconscious|shadow self|ego|superego|id|oedipus complex|trauma|ptsd|post traumatic|anxiety disorder|panic disorder|major depression|bipolar disorder|schizophrenia|borderline personality|narcissistic|autism spectrum|adhd|obsessive compulsive|ocd|dsm|cognitive behavioral therapy|cbt|dialectical behavior|emdr|neuropsychology|neuroplasticity|dopamine|serotonin|amygdala|prefrontal cortex|hippocampus|working memory|long term memory|short term memory|perception|sensation|conditioned response|milgram|stanford prison|conformity|obedience|bystander effect|emotional intelligence|personality traits|big five|introversion|extroversion|myers briggs|iq|psychometrics|mental model',
    // medium (2)
    'cognition|cognitive|behavior|behaviour|behavioral|behavioural|emotion|emotions|emotional|empathy|motivation|intrinsic|extrinsic|memory|recall|forgetting|attention|learning|reinforcement|punishment|stimulus|stimuli|response|habit loop|addiction|compulsion|phobia|neurosis|psychosis|hallucination|delusion|depression|depressive|anxiety|anxious|stress|burnout|resilience|coping|grief|mourning|self esteem|self efficacy|identity|personality|temperament|childhood|adolescence|parenting|therapy|therapist|counseling|counselling|patient|client|mental health|wellbeing|mindset|intuition|decision making|judgment|judgement|bias|biases|stereotype|prejudice|persuasion|social influence',
    // light (1)
    'mind|brain|mental|feeling|feelings|thought|thoughts|mood|sleep|dream|dreams|fear|anger|happiness|joy|sadness|lonely|loneliness'
  ],
  ['Self-help',
    // strong (3)
    'self help|self improvement|personal development|personal growth|atomic habits|habit building|habit stacking|habit tracker|morning routine|evening routine|time management|productivity|deep work|getting things done|pomodoro|procrastination|overcome procrastination|goal setting|smart goals|willpower|self discipline|self mastery|self confidence|build confidence|boost confidence|public speaking|communication skills|how to win friends|influence people|charisma|assertiveness|boundaries|emotional mastery|mindfulness|meditation practice|gratitude journal|journaling|declutter|minimalism|ikigai|kaizen|growth mindset|grit|life hacks|daily routine|focus|laser focus|flow state|digital minimalism|dopamine detox|burnout recovery|work life balance|stress management|anger management|positive thinking|affirmations|visualization|law of attraction|manifestation|inner peace|find your purpose|find your why|stop worrying|overthinking|stop overthinking|seven habits|7 habits|four hour workweek|subtle art|think and grow rich|power of habit|power of now|48 laws of power|compound effect|miracle morning|essentialism|make time|tiny habits|cant hurt me|ego is the enemy|obstacle is the way|daily stoic',
    // medium (2)
    'habits|habit|routine|routines|productive|procrastinate|discipline|disciplined|mindful|gratitude|affirmation|checklist|workbook|actionable|takeaway|takeaways|exercise|exercises|challenge|transform|transformation|breakthrough|unlock|unleash|mastery|supercharge|level up|step by step|practical guide|life changing|success|successful|fulfillment|fulfilment|happiness|happy|clarity|calm|serene|simplify|prioritize|priorities|distraction|distractions|multitasking|energy|motivation|motivated|inspire|inspiration|empower|empowerment|potential|limitless|resilient|confident|courage|fearless',
    // light (1)
    'goal|goals|plan|daily|better|improve|change|life|mind|focus|calm|peace|joy|tips|guide|steps|rules|principles|secrets'
  ],
  ['Science',
    // strong (3)
    'physics|quantum mechanics|quantum physics|quantum field|quantum entanglement|quantum state|relativity|general relativity|special relativity|spacetime|thermodynamics|entropy|electromagnetism|electromagnetic|particle physics|standard model|higgs boson|quark|lepton|photon|electron|proton|neutron|nuclear physics|nuclear power|nuclear fusion|fission|astrophysics|astronomy|cosmology|big bang|black hole|dark matter|dark energy|supernova|nebula|exoplanet|galaxy|galaxies|solar system|chemistry|organic chemistry|inorganic chemistry|physical chemistry|biochemistry|periodic table|molecule|molecules|molecular|chemical bond|covalent bond|ionic bond|hydrogen bond|catalyst|enzyme|polymer|stoichiometry|acid base|oxidation|reduction|electrochemistry|biology|molecular biology|cell biology|evolutionary biology|natural selection|darwinian|genetics|genome|genomics|dna|rna|mrna|crispr|chromosome|mutation|heredity|photosynthesis|cellular respiration|mitochondria|ribosome|protein folding|stem cell|cell division|mitosis|meiosis|eukaryotic|prokaryotic|microbiology|virology|bacteriology|ecology|ecosystem|ecosystems|biodiversity|climate change|global warming|greenhouse gas|carbon cycle|geology|plate tectonics|seismology|volcanology|mineralogy|paleontology|fossil|fossils|botany|zoology|entomology|ornithology|marine biology|oceanography|meteorology|scientific method|hypothesis|experimental|optics|acoustics|fluid dynamics|aerodynamics|materials science|nanotechnology|biotechnology',
    // medium (2)
    'science|scientific|scientist|scientists|laboratory|experiment|experiments|atom|atoms|atomic|isotope|ion|ions|compound|reaction|reactions|element|elements|crystal|plasma|gravity|gravitational|velocity|acceleration|momentum|wavelength|frequency|spectrum|radiation|radioactive|magnetic|electric|voltage|current|circuit|laser|telescope|microscope|planet|planets|star|stars|orbit|orbital|comet|asteroid|universe|cosmos|species|organism|organisms|evolution|evolve|adaptation|habitat|predator|prey|symbiosis|bacteria|virus|fungi|algae|flora|fauna|mammal|reptile|amphibian|vertebrate|invertebrate|tissue|membrane|nucleus|gene|genes|genetic|allele|phenotype|genotype|atmosphere|biosphere|lithosphere|glacier|erosion|sediment|strata',
    // light (1)
    'nature|natural|energy|matter|force|mass|light|heat|sound|wave|waves|field|space|time|earth|ocean|climate|weather|water|air|soil|plant|animal|life'
  ],
  ['Medicine',
    // strong (3)
    'medicine|medical|clinical|clinical trial|randomized controlled|placebo|pathology|pathophysiology|pharmacology|pharmacokinetics|pharmacodynamics|anatomy|gross anatomy|physiology|cardiology|neurology|oncology|hematology|haematology|endocrinology|gastroenterology|nephrology|pulmonology|rheumatology|dermatology|ophthalmology|otolaryngology|orthopedics|orthopaedics|pediatrics|paediatrics|obstetrics|gynecology|gynaecology|urology|anesthesiology|radiology|immunology|epidemiology|public health|internal medicine|emergency medicine|family medicine|surgery|surgical|surgeon|diagnosis|differential diagnosis|prognosis|etiology|aetiology|symptomatology|biopsy|autopsy|chemotherapy|radiotherapy|immunotherapy|antibiotic|antibiotics|antiviral|analgesic|anesthetic|vaccine|vaccination|immunization|dosage|prescription|contraindication|side effects|adverse effects|hypertension|hypotension|diabetes mellitus|myocardial infarction|arrhythmia|atherosclerosis|stroke|aneurysm|embolism|thrombosis|pneumonia|asthma|copd|tuberculosis|malaria|dengue|hepatitis|cirrhosis|pancreatitis|renal failure|carcinoma|sarcoma|leukemia|lymphoma|melanoma|metastasis|tumor|tumour|malignant|benign|sepsis|necrosis|ischemia|inflammation|autoimmune|allergy|anaphylaxis|blood cell|cancer cell|t cell|antibody|antibodies|antigen|hemoglobin|cholesterol|insulin|thyroid|mri|ct scan|ultrasound|ecg|ekg|eeg|endoscopy|laparoscopy|icu|intensive care|mbbs|md|harrisons|grays anatomy|lancet|nejm|who',
    // medium (2)
    'doctor|doctors|physician|physicians|nurse|nursing|hospital|clinic|patient|patients|ward|outpatient|inpatient|symptom|symptoms|syndrome|disease|diseases|disorder|illness|infection|infectious|contagious|chronic|acute|congenital|hereditary|lesion|ulcer|fracture|hemorrhage|haemorrhage|edema|oedema|fever|nausea|fatigue|pain|ache|swelling|rash|cough|bleeding|wound|heal|healing|recovery|rehabilitation|treatment|therapy|medication|medicine|drug|drugs|pill|tablet|capsule|injection|intravenous|oral|topical|dose|regimen|screening|prevention|preventive|hygiene|sanitation|nutrition|dietary|vitamin|deficiency|obesity|metabolism|organ|organs|heart|lung|lungs|liver|kidney|kidneys|stomach|intestine|colon|pancreas|spleen|artery|vein|capillary|nerve|spine|bone|muscle|joint|skin|blood|serum|plasma|urine',
    // light (1)
    'health|healthy|care|cure|sick|ill|body|clinic|checkup|test|scan|pulse|pressure|diet|fitness'
  ],
  ['Technology',
    // strong (3)
    'technology|computer science|software engineering|software architecture|programming|computer program|dynamic programming|functional programming|object oriented|algorithm|algorithms|data structure|data structures|big o|time complexity|database|databases|relational database|sql|nosql|postgresql|mysql|mongodb|redis|sqlite|distributed systems|microservices|monolith|cloud computing|aws|azure|gcp|kubernetes|docker|containerization|virtualization|linux|unix|kernel|operating system|operating systems|file system|concurrency|multithreading|deadlock|mutex|semaphore|compiler|compilers|interpreter|assembler|bytecode|networking|tcpip|http|https|dns|tls|ssl|websocket|api|rest api|graphql|grpc|rpc|cybersecurity|infosec|cryptography|encryption|decryption|public key|hash function|firewall|vulnerability|penetration testing|malware|ransomware|machine learning|deep learning|neural network|neural networks|transformer|language model|llm|artificial intelligence|natural language processing|computer vision|reinforcement learning|gradient descent|backpropagation|python|javascript|typescript|rust|golang|java|cplusplus|csharp|html|css|react|nodejs|git|github|devops|ci cd|frontend|backend|fullstack|debugging|refactoring|unit testing|test driven|semiconductor|microprocessor|cpu|gpu|fpga|vlsi|embedded systems|firmware|iot|internet of things|blockchain|smart contract|quantum computing|robotics|automation|finite state|design patterns|clean code|pragmatic programmer',
    // medium (2)
    'software|hardware|developer|developers|engineer|engineering|coder|coding|codebase|source code|syntax|runtime|framework|library|package|module|dependency|server|client|browser|endpoint|payload|json|xml|yaml|binary|hexadecimal|bit|byte|bandwidth|latency|throughput|caching|cache|sharding|replication|consensus|raft|paxos|load balancer|proxy|gateway|protocol|packet|router|switch|ethernet|wifi|bluetooth|storage|memory|heap|stack|pointer|garbage collection|thread|process|socket|shell|terminal|bash|command line|script|scripting|deploy|deployment|pipeline|monitoring|logging|telemetry|scalability|reliability|availability|fault tolerance|database|query|index|schema|migration|transaction|acid|dataset|training|inference|token|embedding|prompt|silicon|transistor|chip|circuit|digital|computing|computer|computers|internet|web|app|mobile|android|ios',
    // light (1)
    'tech|code|data|system|systems|network|device|platform|tool|interface|user|cloud|cyber|virtual|online|electronic'
  ],
  ['Maths',
    // strong (3)
    'mathematics|mathematical|maths|math|algebra|linear algebra|abstract algebra|boolean algebra|calculus|multivariable calculus|vector calculus|stochastic calculus|real analysis|complex analysis|functional analysis|numerical analysis|harmonic analysis|topology|algebraic topology|differential topology|geometry|euclidean|non euclidean|analytic geometry|differential geometry|algebraic geometry|projective geometry|trigonometry|differential equation|differential equations|partial differential|ordinary differential|number theory|prime number|prime numbers|riemann hypothesis|fermat|combinatorics|graph theory|game theory|probability theory|bayesian|bayes theorem|markov chain|monte carlo|central limit theorem|law of large numbers|random variable|probability distribution|normal distribution|poisson|binomial|gaussian|statistics|statistical|statistical model|inferential statistics|regression|linear regression|logistic regression|hypothesis testing|p value|confidence interval|variance|standard deviation|covariance|correlation|anova|theorem|lemma|corollary|proof|qed|axiom|axioms|postulate|conjecture|vector space|eigenvalue|eigenvalues|eigenvector|eigenvectors|matrix|matrices|determinant|tensor|hilbert space|banach space|manifold|integral|integrals|integration|differentiation|derivative|derivatives|partial derivative|gradient|divergence|curl|laplacian|fourier transform|fourier series|laplace transform|taylor series|power series|convergence|group theory|ring theory|field theory|galois theory|homomorphism|isomorphism|set theory|cardinality|countable|uncountable|ordinal|cardinal|category theory|functor|mathematical logic|godel|incompleteness|diophantine|modular arithmetic|polynomial|polynomials|quadratic|logarithm|exponential|factorial|permutation|combination|fractal|chaos theory',
    // medium (2)
    'mathematician|mathematicians|equation|equations|formula|formulas|formulae|function|functions|variable|variables|constant|coefficient|exponent|radical|fraction|ratio|proportion|inequality|inequalities|identity|expression|series|sequence|limit|limits|infinity|infinite|finite|continuous|discontinuous|differentiable|integrable|linear|nonlinear|symmetric|asymmetric|orthogonal|orthonormal|scalar|vector|vectors|dot product|cross product|norm|metric|distance|angle|triangle|polygon|circle|sphere|parabola|ellipse|hyperbola|tangent|secant|sine|cosine|cos|sin|tan|radian|pi|euler|fibonacci|golden ratio|prime|integer|integers|rational|irrational|real number|complex number|imaginary|subset|union|intersection|bijection|injection|surjection|domain|codomain|range|graph|vertex|vertices|edge|edges|tree|cycle|planar|probability|sample|population|mean|median|mode|percentile|quartile|histogram|scatter|chi square|t test|z score|optimization|convex|simplex|linear programming|algorithm|numerical|approximation|interpolation',
    // light (1)
    'number|numbers|count|sum|product|root|square|cube|zero|one|curve|line|plane|point|space|set|proof|solve|solution|calculate|calculation'
  ],
  ['History',
    // strong (3)
    'history|historian|historians|historical|historiography|ancient history|medieval|middle ages|modern history|world history|indian history|prehistory|prehistoric|archaeology|archaeological|archaeologist|civilization|civilizations|empire|empires|dynasty|dynasties|kingdom|kingdoms|sultanate|caliphate|colonialism|colonial|imperialism|imperial|decolonization|partition of india|independence movement|indian independence|freedom struggle|quit india|swadeshi|sepoy mutiny|1857|british raj|east india company|mughal|mughals|maurya|mauryan|ashoka|gupta empire|chola|pandya|pallava|maratha|marathas|vijayanagara|delhi sultanate|indus valley|harappan|mohenjo daro|vedic period|magadha|roman empire|roman republic|ancient greece|byzantine|ottoman|persian empire|mesopotamia|sumerian|babylonian|ancient egypt|pharaoh|ming dynasty|qing dynasty|han dynasty|tang dynasty|tokugawa|meiji|feudalism|renaissance|reformation|enlightenment|industrial revolution|french revolution|american revolution|russian revolution|world war|first world war|second world war|cold war|holocaust|crusades|silk road|age of exploration|transatlantic|slave trade|abolition|magna carta|treaty of versailles|peloponnesian|punic wars|napoleonic|victorian|elizabethan|tudor|habsburg|tsar|czar|chronicle|chronicles|biography|autobiography|memoir|archive|archives|primary source|oral history|sapiens',
    // medium (2)
    'century|centuries|era|epoch|age|period|antiquity|ancient|classical|bronze age|iron age|stone age|neolithic|paleolithic|bc|bce|ad|ce|monarch|monarchy|king|queen|emperor|empress|emperor|sultan|raja|maharaja|nawab|peshwa|viceroy|governor general|conquest|invasion|invader|battle|battles|warfare|siege|treaty|armistice|rebellion|revolt|uprising|mutiny|revolution|revolutionary|colony|colonies|settlement|settlers|migration|diaspora|expedition|voyage|explorer|discovery|excavation|artifact|artefact|inscription|inscriptions|manuscript|chronology|lineage|succession|throne|crown|nobility|aristocracy|peasant|peasantry|serf|serfdom|feudal|guild|merchant|trade route|famine|plague|black death|postwar|prewar|interwar|annexation|sovereign|republic|senate|consulate|tribes|tribal|indigenous',
    // light (1)
    'past|war|wars|army|soldiers|ruler|rulers|reign|rule|ruled|founded|conquered|collapsed|legacy|heritage|tradition|ancestors|origin|origins'
  ],
  ['Politics and law',
    // strong (3)
    'politics|political|political science|political theory|geopolitics|geopolitical|diplomacy|diplomatic|foreign policy|international relations|international law|constitution|constitutional|constitutional law|fundamental rights|directive principles|basic structure|parliament|parliamentary|lok sabha|rajya sabha|legislature|legislative|legislation|statute|statutory|amendment|bill of rights|parliamentary bill|legislative bill|money bill|finance bill|amendment bill|act of parliament|judiciary|judicial|judicial review|supreme court|high court|magistrate|tribunal|jurisdiction|jurisprudence|common law|civil law|criminal law|corporate law|contract law|tort law|property law|administrative law|environmental law|human rights|indian penal code|ipc|bharatiya nyaya sanhita|crpc|cpc|evidence act|contract act|companies act|insolvency and bankruptcy|ibc|writ|habeas corpus|mandamus|certiorari|plaintiff|defendant|prosecution|prosecutor|defense counsel|verdict|judgment|judgement|acquittal|conviction|bail|indictment|subpoena|affidavit|arbitration|litigation|lawyer|advocate|attorney|solicitor|barrister|federalism|separation of powers|checks and balances|executive power|democracy|democratic|authoritarianism|totalitarianism|dictatorship|fascism|communism|marxism|liberalism|conservatism|libertarianism|nationalism|populism|secularism|sovereignty|nation state|welfare state|police state|election|elections|electoral|suffrage|ballot|constituency|coalition|opposition|party system|public policy|public administration|governance|bureaucracy|civil services|upsc|indian polity|panchayati raj|article 370|uniform civil code|reservation policy|arthashastra|united nations|security council|nato|european union|g20|brics|saarc|sanctions|treaty|soft power|realpolitik',
    // medium (2)
    'law|laws|legal|illegal|lawful|unlawful|court|courts|judge|judges|justice|bench|bar|counsel|case law|precedent|ruling|appeal|appellate|petition|petitioner|respondent|injunction|decree|ordinance|regulation|regulations|regulatory|compliance|liability|negligence|defamation|fraud|felony|misdemeanor|offence|offense|penalty|sentence|imprisonment|parole|government|governance|minister|ministry|cabinet|prime minister|president|governor|senator|congress|assembly|mayor|municipal|civic|civics|citizen|citizenship|voter|voters|voting|campaign|manifesto|referendum|impeachment|veto|filibuster|lobbying|ideology|ideological|left wing|right wing|centrist|progressive|conservative|radical|reform|welfare|policy|policies|regime|coup|insurgency|terrorism|nuclear deterrence|alliance|embassy|ambassador|summit|bilateral|multilateral|border|territory|annex',
    // light (1)
    'rights|freedom|liberty|equality|justice|citizen|public|nation|national|country|countries|leader|leaders|vote|rule|rules|order|authority|council'
  ],
  ['Religion',
    // strong (3)
    'religion|religious|theology|theological|theologian|scripture|scriptures|sacred text|gospel|gospels|sermon|sermons|prayer|prayers|worship|liturgy|liturgical|sacrament|monastic|monastery|abbey|convent|pilgrimage|salvation|redemption|resurrection|incarnation|reincarnation|samsara|enlightenment|nirvana|moksha|kaivalya|dharma|karma|bhakti|jnana|advaita|vedanta|dvaita|vishishtadvaita|yoga sutra|yoga sutras|pranayama|samadhi|sadhana|tantra|mantra|yantra|puja|aarti|ashram|guru|swami|rishi|muni|sadhu|sannyasa|brahman|atman|maya|ishvara|hinduism|hindu|sanatana dharma|vaishnavism|shaivism|shaktism|buddhism|buddhist|theravada|mahayana|vajrayana|zen|bodhisattva|sangha|four noble truths|eightfold path|dhammapada|tripitaka|sutra|sutras|islam|islamic|muslim|quran|koran|hadith|sunnah|sharia|fiqh|tafsir|sufism|sufi|tawhid|ummah|ramadan|hajj|zakat|salat|imam|caliph|christianity|christian|catholic|protestant|orthodox|evangelical|anglican|baptist|bible|biblical|old testament|new testament|genesis|exodus|psalms|revelation|apostle|disciple|crucifixion|holy spirit|trinity|eucharist|baptism|judaism|jewish|torah|talmud|kabbalah|rabbi|synagogue|sabbath|kosher|sikhism|sikh|guru granth sahib|khalsa|gurdwara|jainism|jain|tirthankara|ahimsa|anekantavada|taoism|taoist|tao te ching|confucianism|shinto|zoroastrianism|bhagavad gita|upanishads|upanishad|vedas|veda|rigveda|yajurveda|samaveda|atharvaveda|ramayana|mahabharata|purana|puranas|bhagavata|spiritual practice|mysticism|mystic|devotion|devotional',
    // medium (2)
    'god|gods|goddess|divine|deity|deities|almighty|creator|lord|heaven|heavenly|hell|afterlife|soul|souls|spiritual|spirituality|sacred|holy|blessed|blessing|grace|mercy|sin|sins|sinner|repentance|forgiveness|faith|faithful|believer|creed|dogma|doctrine|heresy|blasphemy|prophet|prophets|messiah|saint|saints|angel|angels|demon|demons|miracle|miracles|parable|psalm|hymn|chant|chanting|ritual|rituals|ceremony|offering|sacrifice|fasting|meditation|contemplation|ascetic|asceticism|celibacy|monk|nun|priest|pastor|bishop|pope|clergy|church|cathedral|chapel|mosque|masjid|temple|mandir|shrine|altar|pulpit|sect|denomination|ecumenical|interfaith|atheism|agnosticism|theism|monotheism|polytheism|pantheism',
    // light (1)
    'pray|bless|praise|worship|eternal|immortal|celestial|peace|compassion|charity|humility|piety|devout|reverence'
  ],
  ['Fiction',
    // strong (3)
    'a novel|short stories|collected stories|complete stories|anthology|literary fiction|science fiction|sci fi|fantasy novel|mystery novel|crime novel|detective novel|thriller|historical fiction|romance novel|dystopian|cyberpunk|space opera|epic fantasy|urban fantasy|magical realism|novella|fable|fables|fairy tale|fairy tales|folktale|folktales|bildungsroman|trilogy|chronicles of|tales of|prologue|epilogue|dramatis personae|act i|act ii|scene i|scene ii|screenplay|libretto|sonnets|collected poems|selected poems|verse|stanza|protagonist|antagonist',
    // medium (2)
    'novel|novels|fiction|fictional|story|stories|tale|tales|narrator|narrative|plot|chapter one|book one|part one|detective|murderer|suspect|alibi|wizard|sorcerer|dragon|elf|elves|dwarf|dwarves|goblin|vampire|werewolf|ghost|haunted|curse|enchanted|spaceship|starship|alien|aliens|android|cyborg|interstellar|galaxy|quest|prophecy|kingdom|knight|sword|castle|tavern|innkeeper|whispered|murmured|muttered|shrugged|frowned|glanced|stared|sighed|gasped|sobbing|wept|laughed|smirked|grinned|trembled|shivered|footsteps|doorway|corridor|moonlight|shadows|mist|twilight',
    // light (1)
    'bedroom|kitchen|window|rain|wind|silence|darkness|voice|eyes|lips|hands|shoulders|heart|tears|smile|dream|secret|stranger|midnight'
  ]
];

// Well-known authors and book titles (matched in title and first 1,500 chars of text).
const AUTHORS = [
  ['Finance', 'benjamin graham|warren buffett|buffett|aswath damodaran|damodaran|nassim taleb|nassim nicholas taleb|taleb|john hull|john c hull|peter lynch|howard marks|ray dalio|charlie munger|munger|burton malkiel|joel greenblatt|seth klarman|philip fisher|jack bogle|john bogle|morgan housel|robert kiyosaki|monish pabrai|parag parikh|saurabh mukherjea|intelligent investor|security analysis|common stocks and uncommon profits|one up on wall street|random walk down wall street|psychology of money|rich dad poor dad|options futures and other derivatives|fooled by randomness|black swan|antifragile|little book of valuation|coffee can investing|lets talk money'],
  ['Economics', 'adam smith|john maynard keynes|keynes|milton friedman|friedman|friedrich hayek|hayek|joseph schumpeter|schumpeter|thomas piketty|piketty|amartya sen|abhijit banerjee|esther duflo|raghuram rajan|joseph stiglitz|stiglitz|paul krugman|krugman|karl marx|david ricardo|alfred marshall|irving fisher|gregory mankiw|mankiw|daron acemoglu|acemoglu|james robinson|ha joon chang|kaushik basu|arvind subramanian|jean dreze|wealth of nations|das kapital|general theory of employment|road to serfdom|capital in the twenty first century|poor economics|freakonomics|why nations fail|thinking strategically|development as freedom|fault lines'],
  ['Business', 'peter drucker|drucker|michael porter|clayton christensen|christensen|jim collins|peter thiel|eric ries|ben horowitz|philip kotler|kotler|seth godin|geoffrey moore|chris voss|phil knight|walter isaacson|simon sinek|patrick lencioni|marty cagan|zero to one|good to great|built to last|innovators dilemma|lean startup|hard thing about hard things|crossing the chasm|shoe dog|never split the difference|start with why|blue ocean strategy|competitive strategy|effective executive|inspired|high output management|measure what matters'],
  ['Philosophy', 'plato|aristotle|socrates|immanuel kant|kant|friedrich nietzsche|nietzsche|marcus aurelius|seneca|epictetus|albert camus|camus|jean paul sartre|sartre|simone de beauvoir|beauvoir|soren kierkegaard|kierkegaard|arthur schopenhauer|schopenhauer|baruch spinoza|spinoza|rene descartes|descartes|david hume|john locke|ludwig wittgenstein|wittgenstein|martin heidegger|heidegger|bertrand russell|karl popper|thomas kuhn|peter singer|michael sandel|martha nussbaum|slavoj zizek|zizek|michel foucault|foucault|jacques derrida|derrida|gilles deleuze|deleuze|georg hegel|hegel|nicomachean ethics|critique of pure reason|thus spoke zarathustra|beyond good and evil|genealogy of morals|myth of sisyphus|being and time|being and nothingness|tractatus logico|meditations|enchiridion|letters from a stoic|history of western philosophy|sophies world'],
  ['Psychology', 'daniel kahneman|kahneman|amos tversky|tversky|sigmund freud|freud|carl jung|c g jung|b f skinner|ivan pavlov|jean piaget|piaget|viktor frankl|frankl|robert cialdini|cialdini|jonathan haidt|haidt|dan ariely|ariely|richard thaler|martin seligman|seligman|daniel goleman|goleman|bessel van der kolk|gabor mate|esther perel|oliver sacks|thinking fast and slow|mans search for meaning|interpretation of dreams|influence the psychology of persuasion|righteous mind|predictably irrational|body keeps the score|games people play|man who mistook his wife'],
  ['Self-help', 'james clear|stephen covey|covey|dale carnegie|carnegie|cal newport|tim ferriss|ferriss|ryan holiday|mark manson|robin sharma|napoleon hill|tony robbins|carol dweck|dweck|charles duhigg|duhigg|eckhart tolle|tolle|david goggins|goggins|robert greene|brene brown|greg mckeown|nir eyal|bj fogg|mel robbins|jay shetty|ankur warikoo|how to win friends and influence people|7 habits of highly effective|atomic habits|deep work|subtle art of not giving|four hour workweek|think and grow rich|power of habit|power of now|cant hurt me|monk who sold his ferrari|do epic shit'],
  ['Science', 'richard feynman|feynman|stephen hawking|hawking|carl sagan|sagan|charles darwin|darwin|albert einstein|einstein|richard dawkins|dawkins|e o wilson|rachel carson|brian greene|sean carroll|carlo rovelli|rovelli|michio kaku|neil degrasse tyson|bill bryson|kip thorne|roger penrose|penrose|james gleick|ed yong|nick lane|janna levin|origin of species|brief history of time|cosmos|selfish gene|silent spring|elegant universe|short history of nearly everything|surely youre joking mr feynman|seven brief lessons on physics|double helix|astrophysics for people in a hurry'],
  ['Medicine', 'atul gawande|gawande|siddhartha mukherjee|paul kalanithi|kalanithi|henry marsh|abraham verghese|peter attia|attia|matthew walker|emperor of all maladies|being mortal|checklist manifesto|complications|when breath becomes air|do no harm|gene an intimate history|outlive|why we sleep|harrisons principles of internal medicine|grays anatomy|robbins basic pathology'],
  ['Technology', 'donald knuth|knuth|martin kleppmann|kleppmann|robert c martin|martin fowler|kent beck|eric evans|andrew tanenbaum|tanenbaum|brian kernighan|dennis ritchie|bjarne stroustrup|guido van rossum|linus torvalds|bruce schneier|schneier|ian goodfellow|andrej karpathy|francois chollet|aurelien geron|designing data intensive applications|clean code|clean architecture|pragmatic programmer|art of computer programming|introduction to algorithms|structure and interpretation of computer programs|gang of four|code complete|mythical man month|c programming language|operating system concepts'],
  ['Maths', 'euclid|carl friedrich gauss|gauss|leonhard euler|euler|srinivasa ramanujan|ramanujan|terence tao|g h hardy|paul erdos|erdos|gilbert strang|walter rudin|rudin|michael spivak|spivak|sheldon axler|axler|serge lang|michael artin|joseph gallian|james munkres|munkres|steven strogatz|strogatz|jordan ellenberg|edward frenkel|nassau|elements of euclid|principles of mathematical analysis|linear algebra done right|mathematicians apology|godel escher bach|how not to be wrong|infinite powers|joy of x'],
  ['History', 'yuval noah harari|harari|william dalrymple|dalrymple|ramachandra guha|guha|romila thapar|thapar|irfan habib|bipan chandra|satish chandra|sanjeev sanyal|manu s pillai|shashi tharoor|jawaharlal nehru|nehru|eric hobsbawm|hobsbawm|jared diamond|mary beard|tom holland|peter frankopan|frankopan|antony beevor|barbara tuchman|niall ferguson|simon schama|herodotus|thucydides|edward gibbon|gibbon|will durant|durant|guns germs and steel|discovery of india|india after gandhi|anarchy the relentless rise|decline and fall of the roman empire|silk roads|rise and fall of the third reich|freedom at midnight'],
  ['Politics and law', 'kautilya|chanakya|b r ambedkar|ambedkar|m laxmikanth|laxmikanth|d d basu|granville austin|niccolo machiavelli|machiavelli|montesquieu|thomas hobbes|hobbes|jean jacques rousseau|rousseau|john rawls|rawls|robert nozick|hannah arendt|arendt|henry kissinger|kissinger|samuel huntington|francis fukuyama|fukuyama|john mearsheimer|mearsheimer|graham allison|alexis de tocqueville|tocqueville|edmund burke|john stuart mill|ronald dworkin|h l a hart|fali nariman|nani palkhivala|the prince|leviathan|theory of justice|clash of civilizations|end of history|indian polity|introduction to the constitution of india|annihilation of caste|pax indica'],
  ['Religion', 'adi shankara|shankara|shankaracharya|swami vivekananda|vivekananda|ramakrishna|paramahansa yogananda|yogananda|sri aurobindo|aurobindo|ramana maharshi|patanjali|gautama buddha|buddha|dalai lama|thich nhat hanh|alan watts|jalaluddin rumi|rumi|kabir|tulsidas|valmiki|vyasa|saint augustine|thomas aquinas|aquinas|martin luther|c s lewis|karen armstrong|mircea eliade|autobiography of a yogi|mere christianity|confessions of saint augustine|gospel of sri ramakrishna|complete works of swami vivekananda|bhagavad gita as it is'],
  ['Fiction', 'fyodor dostoevsky|dostoevsky|leo tolstoy|tolstoy|george orwell|orwell|munshi premchand|premchand|rabindranath tagore|tagore|william shakespeare|shakespeare|jane austen|austen|charles dickens|dickens|franz kafka|kafka|gabriel garcia marquez|marquez|haruki murakami|murakami|agatha christie|arthur conan doyle|j r r tolkien|tolkien|frank herbert|isaac asimov|asimov|ursula k le guin|ursula le guin|r k narayan|salman rushdie|rushdie|arundhati roy|vikram seth|jhumpa lahiri|ruskin bond|amitav ghosh|chetan bhagat|khushwant singh|ernest hemingway|hemingway|f scott fitzgerald|fitzgerald|virginia woolf|james joyce|anton chekhov|chekhov|victor hugo|alexandre dumas|herman melville|mark twain|mary shelley|bram stoker|miguel de cervantes|cervantes|jorge luis borges|borges|italo calvino|calvino|milan kundera|kundera|kazuo ishiguro|ishiguro|toni morrison|stephen king|j k rowling|neil gaiman|brandon sanderson|crime and punishment|brothers karamazov|war and peace|anna karenina|nineteen eighty four|animal farm|godan|gaban|gitanjali|gora|malgudi days|midnights children|god of small things|suitable boy|train to pakistan|pride and prejudice|great gatsby|to kill a mockingbird|catcher in the rye|lord of the rings|the hobbit|dune|sherlock holmes|frankenstein|dracula|don quixote|one hundred years of solitude|the alchemist|metamorphosis|the trial|brave new world|fahrenheit 451|moby dick|wuthering heights|jane eyre|les miserables|count of monte cristo|picture of dorian gray|slaughterhouse five|norwegian wood|kafka on the shore|murder on the orient express']
];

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
  // Fold Latin diacritics while keeping non-Latin scripts intact.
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
const TERM_MAP = new Map();     // phrase -> Array<[shelfIdx, weight, termId]>
const AUTHOR_MAP = new Map();   // phrase -> Array<[shelfIdx, termId]>
const FIRST_TERM = new Set();   // first word of multi-word terms
const FIRST_AUTH = new Set();   // first word of multi-word author/book phrases
let MAX_N = 1, MAX_AUTH_N = 1, NEXT_ID = 1;

function indexList(map, firstSet, shelfIdx, listStr, weight, isAuthor) {
  for (const raw of listStr.split('|')) {
    const toks = tokenize(raw);
    if (!toks.length) continue;
    const key = toks.join(' ');
    let arr = map.get(key);
    if (!arr) { arr = []; map.set(key, arr); }
    if (arr.some((e) => e[0] === shelfIdx)) continue;
    const id = NEXT_ID++;
    arr.push(isAuthor ? [shelfIdx, id] : [shelfIdx, weight, id]);
    if (toks.length > 1) {
      firstSet.add(toks[0]);
      if (isAuthor) { if (toks.length > MAX_AUTH_N) MAX_AUTH_N = toks.length; }
      else { if (toks.length > MAX_N) MAX_N = toks.length; }
    }
  }
}

for (const [shelf, s3, s2, s1] of LEX) {
  const i = IDX[shelf];
  indexList(TERM_MAP, FIRST_TERM, i, s3, 3, false);
  indexList(TERM_MAP, FIRST_TERM, i, s2, 2, false);
  indexList(TERM_MAP, FIRST_TERM, i, s1, 1, false);
}
for (const [shelf, list] of AUTHORS) indexList(AUTHOR_MAP, FIRST_AUTH, IDX[shelf], list, 1, true);

// Research paper structural regexes (linear, non-backtracking).
const RE_ARXIV_EXPLICIT = /\barxiv\s*[:/]?\s*\d{4}\.\d{4,5}(?:v\d+)?\b/i;
const RE_ARXIV_NUM = /\b(?:1[0-9]|2[0-9])(?:0[1-9]|1[0-2])\.\d{4,5}(?:v\d+)?\b/;
const RE_DOI_TEXT = /\b10\.\d{4,9}\/[^\s"<>]{3,80}/;
const RE_DOI_TITLE = /\b(?:doi[\s:_-]*)?10\.\d{4,9}[/_][a-z0-9._-]{3,60}/i;
const RE_ABSTRACT = /(?:^|[\r\n])\s*(?:[Aa]bstract|ABSTRACT|A\s+B\s+S\s+T\s+R\s+A\s+C\s+T)\s*(?:[:.\-—]|[\r\n]+\s*[A-Z]|\s+[A-Z][a-z]{1,15}\s)/;
const RE_ABSTRACT_CAPS = /(?:^|[\r\n])\s*ABSTRACT\b/;
const RE_KEYWORDS = /(?:^|[\r\n])\s*(?:key\s*words|index\s+terms|jel\s+classification|msc\s+classification)\s*[:.\-—]/i;
const RE_NUM_SEC = /(?:^|[\r\n])\s*(?:1\.?\s+introduction|i\.?\s+introduction|2\.?\s+(?:literature\s+review|related\s+work|methodology|methods|background|model|data)|3\.?\s+(?:methodology|methods|data|results|empirical))\b/i;
const RE_REFS_HEAD = /(?:^|[\r\n])\s*(?:\d+\.?\s*)?(?:references|bibliography|works\s+cited)\s*(?:[\r\n]|$)/i;
const RE_CITE_INLINE = /\([A-Z][a-z]{1,24}(?:\s+(?:and|&)\s+[A-Z][a-z]{1,24}|\s+et\s+al\.?),?\s*(?:19|20)\d{2}[a-z]?\)/;
const RE_ET_AL = /\bet\s+al\./i;
const RE_JOURNAL = /\b(?:vol(?:ume)?\.?\s*\d{1,4}\s*,?\s*(?:no\.?|issue)\s*\d{1,4}|pp\.\s*\d{1,5}\s*[-–]\s*\d{1,5}|issn\s*\d{4}-\d{3}[\dx]|proceedings\s+of\s+(?:the\s+)?[a-z]+|journal\s+of\s+[a-z]+|quarterly\s+journal\s+of|american\s+economic\s+review|review\s+of\s+financial\s+studies|econometrica)\b/i;
const RE_AFFIL = /\b(?:department\s+of\s+[a-z]+|school\s+of\s+[a-z]+|faculty\s+of\s+[a-z]+|institute\s+of\s+technology|corresponding\s+author|@[\w.-]{1,40}\.(?:edu|ac\.[a-z]{2}))\b/i;
const RE_WORKING = /\b(?:nber\s+working\s+paper|ssrn(?:\s+electronic|\s+working|\s*[:#]?\s*\d)?|working\s+paper\s+(?:no\.?|series|#)?\s*\d|discussion\s+paper\s+(?:no\.?|dp)?\s*\d|cepr\s+discussion|imf\s+working\s+paper|rbi\s+working\s+paper|preprint\s+submitted|manuscript\s+received)\b/i;
const RE_PAPER_PHRASE = /\b(?:in\s+this\s+paper,?\s+we|this\s+paper\s+(?:examines|investigates|studies|presents|proposes|analyzes|analyses|shows|explores)|we\s+propose\s+a|robustness\s+checks?|empirical\s+results|literature\s+review)\b/i;
const RE_TEXTBOOK = /\b(?:table\s+of\s+contents|textbook|edition\s+copyright|all\s+rights\s+reserved\s*\.\s*no\s+part\s+of\s+this\s+book)\b/i;

// Narrative dialogue cues for Fiction.
const RE_QUOTE = /["“][^"”\n]{10,240}["”]/g;
const RE_DIALOG_ATTR = /\b(?:he|she)\s+(?:said|asked|replied|whispered|murmured|muttered|shouted|cried|answered|exclaimed)\b/gi;
const RE_LIT_ACTION = /\b(?:he|she)\s+(?:whispered|murmured|muttered|stared|frowned|shrugged|glanced|sighed|trembled|shivered|nodded)\b/gi;
const RE_HIST_OF = /\bhistory\s+of\b/;

function isResearchPaper(rawTitle, text, article) {
  if (article) return false;
  const t = rawTitle || '', body = text || '', head = body.slice(0, 4000);
  const hasAbstract = RE_ABSTRACT.test(head) || RE_ABSTRACT_CAPS.test(head);
  const hasArxivTitle = RE_ARXIV_EXPLICIT.test(t) || (RE_ARXIV_NUM.test(t) && (hasAbstract || /v\d+\b/i.test(t)));
  const hasArxivBody = RE_ARXIV_EXPLICIT.test(head);
  const hasDoiTitle = RE_DOI_TITLE.test(t);
  const hasDoiBody = RE_DOI_TEXT.test(body);
  const hasWorking = RE_WORKING.test(t) || RE_WORKING.test(head);

  if (hasAbstract && (hasArxivTitle || hasArxivBody || hasDoiTitle || hasDoiBody || hasWorking)) return true;
  if (!body && (RE_ARXIV_EXPLICIT.test(t) || RE_WORKING.test(t))) return true;

  let cues = 0;
  if (hasArxivTitle || hasArxivBody) cues++;
  if (hasDoiTitle || hasDoiBody) cues++;
  if (hasWorking) cues++;
  if (RE_KEYWORDS.test(head)) cues++;
  if (RE_NUM_SEC.test(body)) cues++;
  if (RE_REFS_HEAD.test(body) || RE_CITE_INLINE.test(body)) cues++;
  if (RE_ET_AL.test(body)) cues++;
  if (RE_JOURNAL.test(head)) cues++;
  if (RE_AFFIL.test(head)) cues++;
  if (RE_PAPER_PHRASE.test(head)) cues++;

  if (hasAbstract) return cues >= (RE_TEXTBOOK.test(head) ? 3 : 2);
  return (hasArxivTitle || hasDoiBody || hasWorking) && cues >= 3;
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
  if (!folder) return { exact: -1, toks: [] };
  const parts = String(folder).split(/[/\\]+/).map((p) => p.trim()).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    const cleaned = normalize(parts[i], true).replace(/\(\d+\)/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned || GENERIC_FOLDER.has(cleaned)) continue;
    const toks = cleaned.match(TOK_RE) || [];
    if (!toks.length) continue;
    const joined = toks.join(' ');
    if (GENERIC_FOLDER.has(joined)) continue;
    // Strip trailing generic words like "books", "pdfs", "notes", "folder"
    const trimmed = toks.filter((w) => !GENERIC_FOLDER.has(w));
    const key = trimmed.join(' ');
    let exact = FOLDER_MAP.get(joined);
    if (exact === undefined && key) exact = FOLDER_MAP.get(key);
    if (exact === undefined && trimmed.length) {
      for (const w of trimmed) {
        const hit = FOLDER_MAP.get(w) ?? FOLDER_MAP.get(singular(w));
        if (hit !== undefined) { exact = hit; break; }
      }
    }
    if (exact === RP && article) exact = undefined;
    return { exact: exact === undefined ? -1 : exact, toks };
  }
  return { exact: -1, toks: [] };
}

// Utility bills, invoices, receipts and tickets are not books or law.
const RE_UTIL_DOC = /\b(?:electricity|water|gas|power|utility|broadband|internet|mobile|phone|telephone|postpaid|prepaid|wifi|cable|dth|credit\s*card|hospital|medical|hotel|restaurant|maintenance|rent)\s+bill\b|\b(?:tax\s+)?invoice\b|\b(?:payment\s+|fee\s+|order\s+|booking\s+)?receipt\b|\b(?:e-?ticket|boarding\s+pass|train\s+ticket|flight\s+ticket|bus\s+ticket|movie\s+ticket|pnr)\b|\b(?:payslip|pay\s+slip|salary\s+slip)\b/i;

export function shelfFor({ title, folder, text, article } = {}) {
  const rawTitle = String(title || '');
  const rawText = String(text || '').slice(0, 12000);
  const isArticle = Boolean(article);

  if (RE_UTIL_DOC.test(rawTitle) && rawText.length < 400) return null;
  if (isResearchPaper(rawTitle, rawText, isArticle)) return SHELVES[RP];

  const scores = new Float64Array(SHELVES.length);
  const titleHits = new Float64Array(SHELVES.length);
  const textDistinct = new Uint16Array(SHELVES.length);
  const fInfo = folderShelf(folder, isArticle);

  if (fInfo.exact >= 0) {
    if (fInfo.exact === RP && !isArticle) return SHELVES[RP];
    scores[fInfo.exact] += 8.0;
  } else if (fInfo.toks.length) {
    const seen = new Set();
    scanTokens(fInfo.toks, TERM_MAP, FIRST_TERM, MAX_N, (hits) => {
      for (const [s, w, id] of hits) {
        if (seen.has(id)) continue;
        seen.add(id);
        scores[s] += w * 2.5;
      }
    });
  }

  // Title evidence (strongest).
  const titleToks = tokenize(rawTitle, true);
  if (titleToks.length) {
    const seenT = new Set();
    let histWordBoost = 0;
    scanTokens(titleToks, TERM_MAP, FIRST_TERM, MAX_N, (hits, key) => {
      for (const [s, w, id] of hits) {
        if (seenT.has(id)) continue;
        seenT.add(id);
        const add = w * 3.5;
        titleHits[s] += add;
        if (s === HIS && (key === 'history' || key === 'historical')) histWordBoost += add;
      }
    });
    const seenA = new Set();
    scanTokens(titleToks, AUTHOR_MAP, FIRST_AUTH, MAX_AUTH_N, (hits) => {
      for (const [s, id] of hits) {
        if (seenA.has(id)) continue;
        seenA.add(id);
        titleHits[s] += 10.0;
      }
    });
    // "History of <subject>" belongs to <subject> when another subject is named in the title.
    if (histWordBoost > 0 && RE_HIST_OF.test(titleToks.join(' '))) {
      let otherMax = 0;
      for (let i = 0; i < SHELVES.length; i++) if (i !== HIS && titleHits[i] > otherMax) otherMax = titleHits[i];
      if (otherMax >= 7.0) titleHits[HIS] = Math.max(0, titleHits[HIS] - histWordBoost * 0.85);
    }
    for (let i = 0; i < SHELVES.length; i++) scores[i] += titleHits[i];
  }

  // Text evidence (distinct terms with per-term cap, length-normalised).
  if (rawText) {
    const textToks = tokenize(rawText, false);
    const wordCount = textToks.length;
    if (wordCount > 0) {
      const counts = new Map();
      const rawScores = new Float64Array(SHELVES.length);
      const decay = [1.0, 0.35, 0.15];
      scanTokens(textToks, TERM_MAP, FIRST_TERM, MAX_N, (hits) => {
        for (const [s, w, id] of hits) {
          const c = counts.get(id) || 0;
          if (c >= 3) continue;
          counts.set(id, c + 1);
          if (c === 0) textDistinct[s]++;
          rawScores[s] += w * decay[c];
        }
      });
      const lenFactor = 1 / Math.sqrt(Math.max(1, wordCount / 250));
      for (let i = 0; i < SHELVES.length; i++) scores[i] += rawScores[i] * lenFactor;

      // Author / book title evidence in first ~1,500 chars.
      const headToks = tokenize(rawText.slice(0, 1500), false);
      if (headToks.length) {
        const seenHA = new Set();
        scanTokens(headToks, AUTHOR_MAP, FIRST_AUTH, MAX_AUTH_N, (hits) => {
          for (const [s, id] of hits) {
            if (seenHA.has(id)) continue;
            seenHA.add(id);
            scores[s] += 4.5;
            textDistinct[s]++;
          }
        });
      }

      // Narrative prose + dialogue cue for Fiction.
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

  // Pick winner only with minimum score and clear lead over runner-up.
  let best = -1, bestScore = 0, secondScore = 0;
  for (let i = 0; i < SHELVES.length; i++) {
    if (i === RP) continue;
    const sc = scores[i];
    if (sc > bestScore) { secondScore = bestScore; bestScore = sc; best = i; }
    else if (sc > secondScore) secondScore = sc;
  }

  if (best < 0 || bestScore < 5.5) return null;
  // If only text contributed (no title/folder support), require at least 2 distinct terms.
  if (titleHits[best] === 0 && fInfo.exact !== best && textDistinct[best] < 2) return null;
  if (secondScore > 0 && (bestScore < secondScore * 1.35 || bestScore - secondScore < 2.0)) return null;
  return SHELVES[best];
}
