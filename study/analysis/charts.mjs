const CONDITIONS = ['short', 'detailed'];
const TOP = 106;
const PLOT_HEIGHT = 190;
const HEIGHT = 350;

function panel(title, rows, participants, left, width, max, unit) {
  const marks = [];
  const y = (value) => TOP + (1 - value / max) * PLOT_HEIGHT;
  const xs = CONDITIONS.map((_, index) => left + width * (index === 0 ? 0.32 : 0.72));
  const xStart = left + 52;
  const xEnd = left + width - 22;

  marks.push(`<text x="${xStart}" y="86" class="panel">${title}</text>`);
  for (let step = 0; step <= 4; step += 1) {
    const value = (step / 4) * max;
    const at = y(value);
    marks.push(`<path d="M${xStart} ${at} H${xEnd}" class="grid"/>`);
    marks.push(`<text x="${xStart - 8}" y="${at + 4}" text-anchor="end">${value}${unit}</text>`);
  }
  CONDITIONS.forEach((condition, index) => {
    const n = rows.filter((row) => row.condition === condition).length;
    const label = index === 0 ? 'Short' : 'Detailed';
    marks.push(`<text x="${xs[index]}" y="321" text-anchor="middle">${label} (n=${n})</text>`);
  });

  if (rows.length === 0) {
    marks.push(
      `<text x="${(xStart + xEnd) / 2}" y="208" text-anchor="middle">No observations</text>`,
    );
  }
  participants.forEach((id, index) => {
    const points = CONDITIONS.map((condition, column) => {
      const row = rows.find((entry) => entry.participantId === id && entry.condition === condition);
      return (
        row && {
          ...row,
          x: xs[column] + (index - (participants.length - 1) / 2) * 4,
          y: y(row.value),
        }
      );
    });
    if (points[0] && points[1]) {
      marks.push(
        `<path d="M${points[0].x} ${points[0].y} L${points[1].x} ${points[1].y}" class="pair"/>`,
      );
    }
    for (const point of points.filter(Boolean)) {
      const value = Number(point.value.toFixed(2));
      marks.push(
        `<circle cx="${point.x}" cy="${point.y}" r="4"><title>${id}, ${point.condition}: ${value}${unit}</title></circle>`,
      );
    }
  });
  return marks.join('\n');
}

function chart(title, description, width, panels) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${HEIGHT}" width="${width}" height="${HEIGHT}" role="img" aria-labelledby="title subtitle">
<title id="title">${title}</title>
<desc id="subtitle">${description}</desc>
<style>
  text { fill: #1f2937; font: 14px system-ui, sans-serif; }
  .title { font-size: 21px; font-weight: 700; }
  .panel { font-weight: 700; }
  .grid { stroke: #c8d1dc; }
  .pair { stroke: #56728c; stroke-width: 1.5; fill: none; }
  circle { fill: #164e73; stroke: white; stroke-width: 1; }
</style>
<rect width="100%" height="100%" fill="white"/>
<text x="24" y="34" class="title">${title}</text>
<text x="24" y="57">${description}</text>
${panels.join('\n')}
</svg>
`;
}

export function renderCharts(report) {
  const times = report.tasks
    .filter((row) => row.status === 'success')
    .map((row) => ({ ...row, value: row.durationMs / 1000 }));
  const maxTime = Math.max(20, Math.ceil(Math.max(0, ...times.map((row) => row.value)) / 20) * 20);
  const sus = report.sus
    .filter((row) => row.score !== null)
    .map((row) => ({ ...row, value: row.score }));
  const description = 'Lines connect the two observations for the same participant.';
  const prefix = report.cohort === 'pilot' ? 'Pilot · ' : '';

  return {
    'task-time.svg': chart(`${prefix}Successful task time by condition`, description, 760, [
      panel(
        'Find an object',
        times.filter((row) => row.taskId === 'find-object'),
        report.participants,
        12,
        360,
        maxTime,
        ' s',
      ),
      panel(
        'Read a label',
        times.filter((row) => row.taskId === 'read-label'),
        report.participants,
        388,
        360,
        maxTime,
        ' s',
      ),
    ]),
    'sus-score.svg': chart(`${prefix}SUS score by condition`, description, 540, [
      panel('Score (0–100)', sus, report.participants, 12, 516, 100, ''),
    ]),
  };
}
