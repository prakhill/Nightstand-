// Finance words WordNet does not know, and Indian <-> international number scales. All offline.
export const TERMS = Object.fromEntries(`EBITDA|Earnings before interest, tax, depreciation and amortisation: a rough measure of profit from running the business.
EBIT|Earnings before interest and tax: operating profit.
PBT|Profit before tax.
PAT|Profit after tax: what is left for the owners.
EPS|Earnings per share: profit for shareholders divided by the number of shares.
PE|Price to earnings: share price divided by earnings per share.
PB|Price to book: share price divided by book value per share.
ROE|Return on equity: profit after tax as a share of the owners' money.
ROCE|Return on capital employed: operating profit as a share of equity plus debt.
ROA|Return on assets: profit as a share of everything the company owns.
ROI|Return on investment: gain divided by the money put in.
WACC|Weighted average cost of capital: the average return that lenders and owners expect, weighted by how much each has put in.
CAPM|Capital asset pricing model: expected return = risk-free rate + beta × the market's extra return.
CAGR|Compound annual growth rate: the steady yearly rate that leads from the first value to the last.
NPV|Net present value: future cash flows in today's money, less the cost.
IRR|Internal rate of return: the discount rate at which net present value is zero.
DCF|Discounted cash flow: valuing something by its future cash in today's money.
FCF|Free cash flow: cash from operations left after capital spending.
FCFF|Free cash flow to the firm: cash available to both lenders and owners.
FCFE|Free cash flow to equity: cash available to the owners after debt.
CFO|Cash flow from operations. Also: chief financial officer.
CAPEX|Capital expenditure: money spent on lasting assets such as plants and machines.
OPEX|Operating expenditure: the everyday costs of running a business.
COGS|Cost of goods sold: the direct cost of what was sold.
SGA|Selling, general and administrative expenses.
EV|Enterprise value: market value of equity plus debt, less cash.
DSO|Days sales outstanding: the average days customers take to pay.
DIO|Days inventory outstanding: the average days stock is held before it is sold.
DPO|Days payable outstanding: the average days a company takes to pay its suppliers.
DSCR|Debt service coverage ratio: cash available divided by interest and repayments due.
LTV|Loan to value: the loan as a share of what the asset is worth.
NPA|Non-performing asset: a loan on which payment is more than 90 days overdue.
GNPA|Gross non-performing assets: bad loans before provisions.
NNPA|Net non-performing assets: bad loans after provisions.
NIM|Net interest margin: interest earned less interest paid, as a share of earning assets.
NII|Net interest income: interest earned less interest paid.
CASA|Current and savings accounts: a bank's low-cost deposits.
CRAR|Capital to risk-weighted assets ratio: how much capital a bank holds against its risks.
CRR|Cash reserve ratio: the share of deposits banks must keep as cash with the RBI.
SLR|Statutory liquidity ratio: the share of deposits banks must hold in safe assets such as government bonds.
MCLR|Marginal cost of funds based lending rate: a bank's own minimum rate for many loans.
AUM|Assets under management: the total money a fund looks after.
NAV|Net asset value: a fund's assets less its liabilities, per unit.
SIP|Systematic investment plan: a fixed amount invested at regular intervals.
NBFC|Non-banking financial company: lends or invests, but is not a bank.
SEBI|Securities and Exchange Board of India: the regulator of the share market.
RBI|Reserve Bank of India: the central bank.
IPO|Initial public offering: a company's first sale of shares to the public.
FPO|Follow-on public offer: a listed company selling more shares to the public.
QIP|Qualified institutional placement: shares sold quickly to large investors.
OCI|Other comprehensive income: gains and losses kept outside the profit and loss account.
MAT|Minimum alternate tax: a minimum tax on book profit.
GST|Goods and services tax.
YOY|Year on year: compared with the same period a year earlier.
QOQ|Quarter on quarter: compared with the quarter before.
BPS|Basis points: hundredths of a percent. 100 bps = 1%.
FII|Foreign institutional investor.
DII|Domestic institutional investor.
ESOP|Employee stock option plan.
IFRS|International Financial Reporting Standards.`.split('\n').map((l) => l.split('|')));
export const term = (w) => { const k = w.replace(/[^\p{L}]/gu, ''); return k.length > 1 && (k === k.toUpperCase() || /^(YoY|QoQ|bps|Capex|Opex|capex|opex)$/.test(k)) ? TERMS[k.toUpperCase()] || null : null; };
const UNIT = { 'lakh crore': 1e12, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, crore: 1e7, crores: 1e7, cr: 1e7, million: 1e6, mn: 1e6, billion: 1e9, bn: 1e9, trillion: 1e12, tn: 1e12 }, INDIA = /^(la|cr)/;
const num = (v) => v.toLocaleString('en-IN', { maximumSignificantDigits: v < 100 ? 4 : 6 }), west = (v) => v >= 1e12 ? num(v / 1e12) + ' trillion' : v >= 1e9 ? num(v / 1e9) + ' billion' : v >= 1e6 ? num(v / 1e6) + ' million' : v.toLocaleString('en-US'), east = (v) => v >= 1e12 ? num(v / 1e12) + ' lakh crore' : v >= 1e7 ? num(v / 1e7) + ' crore' : num(v / 1e5) + ' lakh';
// the amount under the finger, said the other way: "4,500 crore" -> "45 billion"
export function scale(text, i, len) {
  const from = Math.max(0, i - 40), t = text.slice(from, i + len + 40);
  for (const m of t.matchAll(/(?<![\d.,])(\d[\d,]*(?:\.\d+)?)[\s-]*((?:lakhs?|lacs?)[\s-]+(?:crores?|cr)|lakhs?|lacs?|crores?|cr|million|mn|billion|bn|trillion|tn)\b/gi)) {
    const a = from + m.index; if (a >= i + len || a + m[0].length <= i) continue; const u = m[2].toLowerCase().replace(/^la\S+?[\s-]+cr\w*$/, 'lakh crore'), v = parseFloat(m[1].replace(/,/g, '')) * UNIT[u]; if (!(v > 0)) return null; return { said: m[0].replace(/\s+/g, ' '), is: INDIA.test(u) ? west(v) : east(v) };
  } return null;
}
