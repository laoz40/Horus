interface SectionProps {
	header: string;
	action?: React.ReactNode;
	children: React.ReactNode;
}

function Section({ header, action, children }: SectionProps) {
	return (
		<section className="mb-3 flex flex-col gap-1.5 pr-4 pl-4">
			<div className="flex items-center justify-between gap-2">
				<h2 className="text-muted-foreground">{header}</h2>
				{action}
			</div>
			{children}
		</section>
	);
}

export default Section;
