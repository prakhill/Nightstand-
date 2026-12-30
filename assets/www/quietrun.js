// The page without a window that Android starts when the app is closed.
import { S } from './store.js'; import * as Q from './quiet.js'; import { forWidget } from './news.js';
const lookup = () => { try { return localStorage.getItem('ns-lookup') !== 'no'; } catch { return true; } };
try { await S.peek(); await Q.work({ S, lookupOn: lookup, fresh: () => window.Quiet?.headlines(JSON.stringify(forWidget())) }, { morning: location.search === '?morning', tell: (o) => window.Quiet?.tell(JSON.stringify(o)) }); } catch { /* the next round */ } finally { window.Quiet?.done(); }
