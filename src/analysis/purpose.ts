import type { LanguageId, LanguageProfile } from './languages';

type Purpose = 'network' | 'ui' | 'dataProcessing' | 'authentication' | 'database' | 'testing' | 'algorithm' | 'fileSystem';

// Declaration order breaks ties between equally matched purposes.
const BASE_SIGNALS: Record<Purpose, readonly RegExp[]> = {
	network: [/fetch\s*\(/i, /http/i, /request/i, /api/i, /url/i, /endpoint/i],
	ui: [/render/i, /component/i, /view/i, /display/i, /ui/i, /interface/i, /dom/i],
	dataProcessing: [/map\s*\(/i, /filter\s*\(/i, /reduce\s*\(/i, /transform/i, /convert/i, /parse/i],
	authentication: [/auth/i, /login/i, /password/i, /credential/i, /token/i, /permission/i],
	database: [/database/i, /db\./i, /query/i, /sql/i, /mongo/i, /store/i, /save/i, /repository/i],
	testing: [/test/i, /assert/i, /expect/i, /mock/i, /spec/i],
	algorithm: [/algorithm/i, /sort/i, /search/i, /calculate/i, /compute/i],
	fileSystem: [/file/i, /read/i, /write/i, /path/i, /directory/i, /folder/i],
};

const LANGUAGE_SIGNALS: Partial<Record<LanguageId, Partial<Record<Purpose, readonly RegExp[]>>>> = {
	javascript: {
		ui: [/react/i, /angular/i, /vue/i, /component/i, /jsx/i, /tsx/i],
		network: [/axios/i, /fetch/i, /xhr/i],
		database: [/mongoose/i, /sequelize/i, /typeorm/i],
	},
	python: {
		ui: [/flask/i, /django/i, /template/i],
		network: [/requests/i, /urllib/i],
		database: [/sqlalchemy/i, /django\.db/i, /cursor/i],
	},
	java: {
		ui: [/swing/i, /javafx/i, /awt/i],
		network: [/httpclient/i, /urlconnection/i],
		database: [/jdbc/i, /repository/i, /entity/i],
	},
	csharp: {
		ui: [/wpf/i, /xaml/i, /winforms/i],
		network: [/httpclient/i, /webclient/i],
		database: [/entity\s*framework/i, /dbcontext/i],
	},
};

type Detected = ReadonlySet<Purpose>;

const PRIMARY_PHRASES: Record<Purpose, (detected: Detected, code: string) => string> = {
	ui: (d) =>
		`Implements a user interface${d.has('network') ? ' that talks to external services' : d.has('database') ? ' backed by a database' : ''}`,
	network: (_, code) =>
		`Handles network communication${/api|endpoint/i.test(code) ? ', likely as an API or service layer' : ' with external systems'}`,
	dataProcessing: (d) => `Transforms data${d.has('algorithm') ? ' using explicit algorithms' : ''}`,
	database: (d) => `Reads and writes a database${d.has('dataProcessing') ? ' and transforms the results' : ''}`,
	authentication: (d) =>
		`Handles authentication and authorization${d.has('ui') ? ' for a user-facing interface' : d.has('network') ? ' for API endpoints' : ''}`,
	testing: (d) =>
		`Tests ${d.has('ui') ? 'user interface components' : d.has('network') ? 'network code' : d.has('database') ? 'database code' : 'application behavior'}`,
	algorithm: (d) => `Implements algorithms${d.has('dataProcessing') ? ' for data processing' : ''}`,
	fileSystem: (d) => `Works with the file system${d.has('dataProcessing') ? ' and processes file contents' : ''}`,
};

const SECONDARY_LABELS: Record<Purpose, string> = {
	ui: 'user interface',
	network: 'network communication',
	dataProcessing: 'data processing',
	database: 'database access',
	authentication: 'authentication',
	testing: 'testing',
	algorithm: 'algorithms',
	fileSystem: 'file system access',
};

/**
 * Names the snippet's most likely concern by counting keyword signals per purpose. A secondary
 * purpose is mentioned only when it has more than one signal, to keep stray keywords out.
 */
export function summarizePurpose(code: string, profile: LanguageProfile): string {
	const extra = LANGUAGE_SIGNALS[profile.id] ?? {};
	const scores = (Object.keys(BASE_SIGNALS) as Purpose[])
		.map((purpose) => {
			const signals = [...BASE_SIGNALS[purpose], ...(extra[purpose] ?? [])];
			return { purpose, score: signals.filter((signal) => signal.test(code)).length };
		})
		.filter(({ score }) => score > 0)
		.sort((a, b) => b.score - a.score);

	const [primary, secondary] = scores;
	if (!primary) return 'No dominant concern detected; likely general-purpose logic.';

	const detected: Detected = new Set(scores.map(({ purpose }) => purpose));
	const summary = `${PRIMARY_PHRASES[primary.purpose](detected, code)}.`;
	return secondary && secondary.score > 1 ? `${summary} Also: ${SECONDARY_LABELS[secondary.purpose]}.` : summary;
}
