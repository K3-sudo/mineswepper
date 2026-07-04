/**
 * 扫雷 Minesweeper Game
 * Classic minesweeper with left-click reveal, right-click flag, double-click chord
 */

class Minesweeper {
    constructor() {
        this.difficulties = {
            easy: { rows: 9, cols: 9, mines: 10 },
            medium: { rows: 16, cols: 16, mines: 40 },
            hard: { rows: 16, cols: 30, mines: 99 },
        };

        this.currentDifficulty = 'easy';
        this.rows = 9;
        this.cols = 9;
        this.totalMines = 10;
        this.mineCount = 10;

        this.board = [];       // 2D array: each cell { mine, revealed, flagged, adjacentMines }
        this.gameOver = false;
        this.gameWon = false;
        this.firstClickDone = false;
        this.revealedCount = 0;
        this.totalSafeCells = 0;
        this.flaggedCount = 0;

        this.timer = 0;
        this.timerInterval = null;
        this.timerRunning = false;

        this.boardEl = document.getElementById('board');
        this.mineCountEl = document.getElementById('mine-count');
        this.timerEl = document.getElementById('timer');
        this.faceIconEl = document.getElementById('face-icon');
        this.gameStatusEl = document.getElementById('game-status');
        this.restartBtn = document.getElementById('restart-btn');

        this.init();
    }

    init() {
        this.setupDifficultyButtons();
        this.setupRestartButton();
        this.setupBoardContextMenu();
        this.newGame();
    }

    setupDifficultyButtons() {
        const buttons = document.querySelectorAll('.diff-btn');
        buttons.forEach(btn => {
            btn.addEventListener('click', () => {
                buttons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentDifficulty = btn.dataset.difficulty;
                this.newGame();
            });
        });
    }

    setupRestartButton() {
        this.restartBtn.addEventListener('click', () => this.newGame());
    }

    setupBoardContextMenu() {
        this.boardEl.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    newGame() {
        const config = this.difficulties[this.currentDifficulty];
        this.rows = config.rows;
        this.cols = config.cols;
        this.totalMines = config.mines;
        this.mineCount = config.mines;

        this.gameOver = false;
        this.gameWon = false;
        this.firstClickDone = false;
        this.revealedCount = 0;
        this.totalSafeCells = this.rows * this.cols - this.totalMines;
        this.flaggedCount = 0;

        this.board = this.createEmptyBoard();
        this.stopTimer();
        this.timer = 0;
        this.updateTimerDisplay();
        this.updateMineCountDisplay();
        this.updateFace('happy');
        this.gameStatusEl.textContent = '';
        this.gameStatusEl.className = 'game-status';
        this.renderBoard();
    }

    createEmptyBoard() {
        const board = [];
        for (let r = 0; r < this.rows; r++) {
            const row = [];
            for (let c = 0; c < this.cols; c++) {
                row.push({
                    mine: false,
                    revealed: false,
                    flagged: false,
                    adjacentMines: 0,
                });
            }
            board.push(row);
        }
        return board;
    }

    placeMines(excludeRow, excludeCol) {
        // Place mines randomly, excluding the first clicked cell and its neighbors
        const excludeSet = new Set();
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                const rr = excludeRow + dr;
                const cc = excludeCol + dc;
                if (this.isInBounds(rr, cc)) {
                    excludeSet.add(`${rr},${cc}`);
                }
            }
        }

        let minesPlaced = 0;
        while (minesPlaced < this.totalMines) {
            const r = Math.floor(Math.random() * this.rows);
            const c = Math.floor(Math.random() * this.cols);
            const key = `${r},${c}`;

            if (!excludeSet.has(key) && !this.board[r][c].mine) {
                this.board[r][c].mine = true;
                minesPlaced++;
            }
        }

        this.calculateAdjacentMines();
    }

    calculateAdjacentMines() {
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                if (!this.board[r][c].mine) {
                    this.board[r][c].adjacentMines = this.countAdjacentMines(r, c);
                }
            }
        }
    }

    countAdjacentMines(row, col) {
        let count = 0;
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const rr = row + dr;
                const cc = col + dc;
                if (this.isInBounds(rr, cc) && this.board[rr][cc].mine) {
                    count++;
                }
            }
        }
        return count;
    }

    isInBounds(row, col) {
        return row >= 0 && row < this.rows && col >= 0 && col < this.cols;
    }

    handleCellClick(row, col) {
        if (this.gameOver || this.gameWon) return;

        const cell = this.board[row][col];
        if (cell.revealed || cell.flagged) return;

        // First click safety - place mines after first click
        if (!this.firstClickDone) {
            this.firstClickDone = true;
            this.placeMines(row, col);
            this.startTimer();
        }

        this.revealCell(row, col);

        if (cell.mine) {
            this.handleLoss(row, col);
        } else if (this.revealedCount === this.totalSafeCells) {
            this.handleWin();
        }
    }

    handleCellRightClick(row, col) {
        if (this.gameOver || this.gameWon) return;

        const cell = this.board[row][col];
        if (cell.revealed) return;

        // Start timer on first right-click if not already started
        if (!this.firstClickDone) {
            this.firstClickDone = true;
            this.placeMines(row, col);
            this.startTimer();
        }

        cell.flagged = !cell.flagged;
        this.flaggedCount += cell.flagged ? 1 : -1;
        this.mineCount = this.totalMines - this.flaggedCount;
        this.updateMineCountDisplay();
        this.renderBoard();

        // Check win condition after flagging
        if (this.checkWinByFlags()) {
            this.handleWin();
        }
    }

    handleCellDoubleClick(row, col) {
        if (this.gameOver || this.gameWon) return;

        const cell = this.board[row][col];
        if (!cell.revealed || cell.adjacentMines === 0) return;

        // Count flags around this cell
        let flagsAround = 0;
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const rr = row + dr;
                const cc = col + dc;
                if (this.isInBounds(rr, cc) && this.board[rr][cc].flagged) {
                    flagsAround++;
                }
            }
        }

        // If flags match the number, reveal all non-flagged neighbors
        if (flagsAround === cell.adjacentMines) {
            let hitMine = false;
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    if (dr === 0 && dc === 0) continue;
                    const rr = row + dr;
                    const cc = col + dc;
                    if (this.isInBounds(rr, cc)) {
                        const neighbor = this.board[rr][cc];
                        if (!neighbor.revealed && !neighbor.flagged) {
                            this.revealCell(rr, cc);
                            if (neighbor.mine) {
                                hitMine = true;
                            }
                        }
                    }
                }
            }

            if (hitMine) {
                this.handleLoss(row, col);
            } else if (this.revealedCount === this.totalSafeCells) {
                this.handleWin();
            }
        }
    }

    revealCell(row, col) {
        const cell = this.board[row][col];
        if (cell.revealed || cell.flagged) return;

        cell.revealed = true;
        this.revealedCount++;

        // Flood fill for empty cells
        if (!cell.mine && cell.adjacentMines === 0) {
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    if (dr === 0 && dc === 0) continue;
                    const rr = row + dr;
                    const cc = col + dc;
                    if (this.isInBounds(rr, cc)) {
                        this.revealCell(rr, cc);
                    }
                }
            }
        }
    }

    handleLoss(explodedRow, explodedCol) {
        this.gameOver = true;
        this.stopTimer();
        this.updateFace('dead');
        this.gameStatusEl.textContent = '💥 游戏结束！踩到地雷了！';
        this.gameStatusEl.className = 'game-status lose';

        // Reveal all mines
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                if (this.board[r][c].mine && !this.board[r][c].flagged) {
                    this.board[r][c].revealed = true;
                }
                // Mark incorrectly flagged cells
                if (this.board[r][c].flagged && !this.board[r][c].mine) {
                    this.board[r][c].revealed = true;
                    this.board[r][c].wrongFlag = true;
                }
            }
        }

        this.renderBoard(explodedRow, explodedCol);
    }

    handleWin() {
        this.gameWon = true;
        this.stopTimer();
        this.updateFace('win');

        // Auto-flag all remaining mines
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                if (this.board[r][c].mine && !this.board[r][c].flagged) {
                    this.board[r][c].flagged = true;
                }
            }
        }
        this.flaggedCount = this.totalMines;
        this.mineCount = 0;
        this.updateMineCountDisplay();

        this.gameStatusEl.textContent = `🎉 恭喜你赢了！用时 ${this.timer} 秒`;
        this.gameStatusEl.className = 'game-status win';
        this.renderBoard();
    }

    checkWinByFlags() {
        // Win if all mines are correctly flagged and all safe cells are revealed
        if (this.flaggedCount !== this.totalMines) return false;

        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const cell = this.board[r][c];
                // If a flagged cell is not a mine, or a mine is not flagged
                if (cell.flagged !== cell.mine) return false;
            }
        }
        return true;
    }

    startTimer() {
        if (this.timerRunning) return;
        this.timerRunning = true;
        this.timerInterval = setInterval(() => {
            this.timer++;
            this.updateTimerDisplay();
        }, 1000);
    }

    stopTimer() {
        this.timerRunning = false;
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
    }

    updateTimerDisplay() {
        this.timerEl.textContent = String(Math.min(this.timer, 999)).padStart(3, '0');
    }

    updateMineCountDisplay() {
        this.mineCountEl.textContent = this.mineCount;
    }

    updateFace(state) {
        const faces = {
            happy: '😊',
            surprised: '😮',
            dead: '😵',
            win: '😎',
        };
        this.faceIconEl.textContent = faces[state] || '😊';
    }

    renderBoard(explodedRow = -1, explodedCol = -1) {
        this.boardEl.innerHTML = '';
        this.boardEl.style.gridTemplateColumns = `repeat(${this.cols}, 32px)`;
        this.boardEl.style.gridTemplateRows = `repeat(${this.rows}, 32px)`;

        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const cell = this.board[r][c];
                const cellEl = document.createElement('div');
                cellEl.classList.add('cell');

                if (cell.revealed) {
                    cellEl.classList.add('revealed');
                    if (cell.mine) {
                        if (r === explodedRow && c === explodedCol) {
                            cellEl.classList.add('mine-exploded');
                        } else {
                            cellEl.classList.add('mine-revealed');
                        }
                        cellEl.textContent = '💣';
                    } else if (cell.wrongFlag) {
                        cellEl.textContent = '❌';
                    } else if (cell.adjacentMines > 0) {
                        cellEl.textContent = cell.adjacentMines;
                        cellEl.classList.add(`n${cell.adjacentMines}`);
                    }
                } else if (cell.flagged) {
                    cellEl.classList.add('flagged');
                    cellEl.textContent = '🚩';
                }

                // Event listeners
                if (!this.gameOver && !this.gameWon) {
                    cellEl.addEventListener('click', () => this.handleCellClick(r, c));
                    cellEl.addEventListener('contextmenu', (e) => {
                        e.preventDefault();
                        this.handleCellRightClick(r, c);
                    });
                    cellEl.addEventListener('dblclick', () => this.handleCellDoubleClick(r, c));
                }

                // Mouse down effect
                if (!cell.revealed && !cell.flagged && !this.gameOver && !this.gameWon) {
                    cellEl.addEventListener('mousedown', (e) => {
                        if (e.button === 0) {
                            this.updateFace('surprised');
                        }
                    });
                    cellEl.addEventListener('mouseup', () => {
                        this.updateFace('happy');
                    });
                    cellEl.addEventListener('mouseleave', () => {
                        this.updateFace('happy');
                    });
                }

                this.boardEl.appendChild(cellEl);
            }
        }
    }
}

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new Minesweeper();
});
