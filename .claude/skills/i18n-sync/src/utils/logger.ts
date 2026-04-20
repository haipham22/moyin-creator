import chalk from 'chalk';

export const log = {
  info: (msg: string) => console.log(chalk.blue('ℹ'), msg),
  success: (msg: string) => console.log(chalk.green('✓'), msg),
  warn: (msg: string) => console.log(chalk.yellow('⚠'), msg),
  error: (msg: string) => console.log(chalk.red('✗'), msg),

  step: (num: number, msg: string) =>
    console.log(chalk.cyan(`[${num}]`), msg),

  file: (path: string, action: 'modified' | 'created' | 'deleted') => {
    const icon = action === 'created' ? '+' : action === 'deleted' ? '-' : '~';
    const color = action === 'created' ? 'green' : action === 'deleted' ? 'red' : 'yellow';
    console.log(chalk[color](`  ${icon} ${path}`));
  },

  table: (rows: string[][]) => {
    const colWidths = rows[0].map((_, i) =>
      Math.max(...rows.map(r => (r[i] || '').length))
    );
    for (const row of rows) {
      console.log(row.map((cell, i) => cell.padEnd(colWidths[i])).join('  '));
    }
  },

  divider: () => console.log(chalk.gray('─'.repeat(60)))
};
