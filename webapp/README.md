# University Exam Optimizer: web app

A React and Node.js interface for the exam timetabling project. It shows the campus as a 3D hall plan, lets you explore the data and the timetables, and runs the Python algorithms from the browser with live progress.


## Pages

| Page | What it does |
|------|--------------|
| Dashboard | 3D plan of all 26 halls and their desks. Desks fill slot by slot from the chosen timetable. Play through the 63 slots, orbit the campus, click a hall to inspect it. |
| Data Management | Courses, halls, programmes, the shared-students matrix and the time slots, read from the Excel file. One click rebuilds the processed data. |
| Optimization Setup | Choose Greedy, GA, SA, PSO or the Memetic Algorithm, tune every setting, pick a seed and run it. Progress and the convergence curve stream in live. You can also run the full comparison (`src/run_all.py`). |
| Optimization Results | Leaderboard, every seed of every algorithm, convergence curves, and the runs made in the app. |
| Exam Timetable | The 21-day board with every exam and its hall. Filter by programme to see its exams and idle gaps, by hall or by course. Click an exam for its details and the courses it shares students with. |
| Algorithm Details | How each algorithm works, the settings used for the report, and a small interactive demo for each: greedy order, crossover and mutation, the SA acceptance chance, and a 3D particle swarm. |
| Settings | Python path, 3D quality, camera motion and the timetable shown first. |

## Requirements

- Node.js 20.19 or later (22 recommended)
- The Python environment that already runs `src/run_all.py` (pandas, numpy, matplotlib)

## Run it

From the project root:

```bash
cd webapp
npm install
npm run app
```

Then open http://localhost:5175.

`npm run app` builds the interface and starts the server. After the first build, `npm start` is enough.

On start, the server looks for a Python that has every package the project needs (pandas, numpy, matplotlib, pyarrow, openpyxl). It checks the saved setting first, then the Windows `py` launcher, the usual install folder and `python` on the PATH, and it picks the first complete one. **Settings** lists every Python it found and what each one is missing, and you can switch with one click. If none is complete, install the missing packages into the Python that runs `run_all.py`:

```
"C:\Users\<you>\AppData\Local\Programs\Python\Python312\python.exe" -m pip install pandas numpy matplotlib pyarrow openpyxl
```

### Development mode

```bash
npm run dev
```

This starts the API on port 5175 and the Vite dev server with hot reload on http://localhost:5173.

## How it connects to the project

```
webapp/
├── bridge/
│   ├── export_problem.py   # Writes server/data/problem.json from data/processed/processed_data.pkl
│   └── run_algorithm.py    # Runs one algorithm from src/ and prints progress and the result as JSON lines
├── server/
│   ├── index.js            # Express API: data, results, timetables, runs (live stream), settings
│   ├── data/problem.json   # Courses, halls, programmes, slots and shared-student pairs
│   └── runs/               # Runs started from the app (not committed)
├── client/
│   ├── index.html
│   └── src/
│       ├── pages/          # One file per page
│       ├── three/          # 3D hall plan and particle swarm
│       └── components/     # Sidebar layout, charts, slot scrubber
├── package.json
└── vite.config.js
```

- Report results and timetables are read straight from `outputs/`.
- Runs started in the app call `bridge/run_algorithm.py`, which uses the same `src/` code and the same `fast_fitness` as `run_all.py`. Each finished run is saved in `server/runs/` and appears in every timetable picker.
- **Run full comparison** runs `src/run_all.py` and replaces the files in `outputs/`.
- **Rebuild from the Excel file** runs `src/prepare_data.py`, then `bridge/export_problem.py`.

## API

| Method | Path | Returns |
|--------|------|---------|
| GET | `/api/problem` | Problem data for the interface |
| POST | `/api/problem/rebuild` | Starts a data rebuild, returns a job id |
| GET | `/api/results` | Summary, runs and convergence history from `outputs/` |
| GET | `/api/timetables` | Available timetables (report and app runs) |
| GET | `/api/timetables/:id` | One timetable: course, slot, day, period, hall, students |
| GET | `/api/runs` | Runs made in the app |
| POST | `/api/runs` | Starts a run: `{ algorithm, settings, seed, greedyStart }` |
| DELETE | `/api/runs/:id` | Stops a running job |
| POST | `/api/compare` | Starts `src/run_all.py` |
| GET | `/api/jobs/:id/stream` | Live progress of a job (server-sent events) |
| GET, PUT | `/api/settings` | App settings |
| GET | `/api/python` | Python version found with the current setting |
