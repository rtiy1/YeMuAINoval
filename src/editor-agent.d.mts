export interface ParsedAgentChoiceOption {
	key: string;
	label: string;
	description?: string;
	reply?: string;
}

export interface ParsedAgentChoiceQuestion {
	id?: string;
	header?: string;
	question: string;
	isOther?: boolean;
	options: ParsedAgentChoiceOption[];
}

export interface ParsedAgentChoicePrompt {
	intro: string;
	question: string;
	hint: string;
	options: ParsedAgentChoiceOption[];
	questions?: ParsedAgentChoiceQuestion[];
}

export function parseAgentChoicePrompt(value: string): ParsedAgentChoicePrompt | null;
