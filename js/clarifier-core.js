((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GardenClarifier = api;
})(globalThis, () => {
  'use strict';
  const rows = [
    ['markov', 'Markov Chains',
      'Finite-state transitions, stationary distributions, and mixing can be examined from a row-stochastic matrix.',
      'Transition probabilities, initial distributions, step count, stationary distribution, total variation distance, tolerance.',
      'A row-stochastic transition matrix, structural checks for closed classes and period, and a distance trajectory over a specified horizon.',
      'Multiple closed classes, periodicity, or a horizon too short to assess mixing; a fitted matrix also has estimation uncertainty.'],
    ['task-family', 'Continuous Task Family',
      'The bench compares two regression fits on a held-out arc of a synthetic family of related tasks.',
      'Task angle, holdout arc, smoothness penalty, prediction error, label noise, seed.',
      'A fixed task split and seed, matched fits, held-out errors by angle, and a sensitivity run across seeds and penalty levels.',
      'A smoothness penalty can obscure localized changes; synthetic benchmarks do not establish transfer to real tasks.'],
    ['calibration', 'AI Calibration',
      'AI Calibration evaluates held-out probability predictions against observed labels using reliability plots, Brier score, and log loss.',
      'Predicted probability, observed outcome, baseline and adjusted predictions, Brier score, log loss, sample size.',
      'Paired held-out probabilities and observed labels, an explicit baseline, a prespecified scoring rule, and an uncertainty estimate.',
      'Data leakage, sparse probability bins, distribution shift, or mistaking a lower overall score for improvement in every bin.'],
    ['spiking', 'Spiking Neuron',
      'Spiking Neuron simulates leaky integrate-and-fire behavior and reports threshold crossings and firing rate.',
      'Input current, membrane time constant, voltage threshold, reset, time step, spike times, firing rate.',
      'Controlled parameter sweeps, voltage and spike-time traces, a fixed measurement window, and a time-step sensitivity check.',
      'Time-step artifacts, transient effects, or treating a simplified neuron as a validated biological model.'],
    ['experiments', 'Experiment Design',
      'Experiment Design lays out factorial runs and shows which effects are aliased before you collect data.',
      'Factors and their levels, response and units, interactions, run order, replication, design resolution.',
      'A randomized or blocked run sheet, run-level response data, and an analysis that respects aliasing and estimates uncertainty.',
      'Aliased interactions, uncontrolled drift, and too few independent replicates to estimate noise.'],
    ['circuit', 'Circuit Studio',
      'Circuit Studio can capture the schematic and check predicted operating points or AC/noise behavior where the circuit and models are supported.',
      'Component values and tolerances, source and load, measurement nodes, voltage/current or frequency response, acceptance limits.',
      'A schematic, documented component models, boundary conditions, and a measured trace or independent reference under matching conditions.',
      'Unsupported component models, ignored parasitics, uncertain tolerances, or mismatch between simulated and measured conditions.']
  ];
  const examples = {
    calibration: {idea:'Our classifier looks overconfident. Would recalibration help?', known:'We have a frozen classifier that returns a probability for each case.', assumptions:'The holdout cases represent the population we care about.', data:'A separate calibration split and a held-out test set with labels and paired probabilities.', criterion:'A lower Brier score on the held-out set, with a paired uncertainty interval that excludes zero improvement.', limits:'Rare outcomes may leave some probability bins sparse.'},
    markov: {idea:'This finite-state Markov chain seems to settle quickly. Does it mix in 50 steps from every starting state?', known:'The six states and one-step transition probabilities are specified.', assumptions:'The transition matrix is fixed over time.', data:'A row-stochastic matrix for all six states.', criterion:'A unique stationary distribution and worst-start total variation distance of at most 0.01 at step 50.', limits:'The result applies to the supplied matrix, not to uncertainty in how it was estimated.'},
    experiments: {idea:'Can a fractional factorial design tell us which oven settings affect coating thickness?', known:'Temperature, dwell time, fan speed, and humidity can each be set at two levels.', assumptions:'Higher-order interactions may be small over the proposed factor ranges.', data:'A thickness gauge and time for eight treatment combinations plus four replicate runs.', criterion:'Identify which prespecified effects change mean thickness by at least 5 µm, with uncertainty reported.', limits:'Blocks may be needed if ambient conditions change between batches.'}
  };
  const fields = ['idea','known','assumptions','data','criterion','limits'];
  const join = (...lines) => lines.filter(Boolean).join('\n');
  const prep = {
    markov:'Bring the finite transition matrix and starting distribution. Use the distance trajectory to check your own tolerance; the bench summary uses 0.25.',
    'task-family':'Bring a synthetic family setup, a held-out arc and a fixed seed. This bench does not load a table of external tasks.',
    calibration:'Bring probability A, the binary outcome, and optional probability B for the same held-out cases. Fit any recalibration elsewhere, on separate data. The built-in paired interval assumes independent rows.',
    spiking:'Bring the model parameters and stimulus. For a custom measurement window, check spike times in that window.',
    experiments:'Bring the factor levels and run budget. Check the alias chains for the exact effects you need before collecting responses.',
    circuit:'Bring the schematic, source and load conditions, supported component models, and spec. Treat model output and measured hardware evidence separately.'
  };
  const link=(id, reason, mode='supported') => {
    const row=rows.find(item=>item[0]===id);
    return {mode, id, href:'#'+id, name:row[1], reason:reason||row[2], prep:prep[id]};
  };
  const bounded=(id,reason,prep)=>({...link(id,reason,'illustration'),prep});
  const stop=(reason, prep='', mode='no-fit', options=[]) => ({mode, href:'', name:'', reason, prep, options});
  function analyze(input) {
    const d=Object.fromEntries(fields.map(k=>[k,String(input?.[k]??'').trim().slice(0,k==='idea'?1600:1000)]));
    if (!d.idea) return null;
    const idea=d.idea, context=[idea,d.data].join(' '), full=[context,d.criterion,d.limits].join(' ');
    const over = (rx, max) => [...full.matchAll(rx)].some(m=>Number(m[1].replace(/,/g,'')) > max);
    const finiteTooLarge=over(/(\d[\d,]*)[ -]*states?\b/gi,100);
    const horizonTooLong=over(/(\d[\d,]*)[ -]*(?:steps?|transitions?)\b/gi,250);
    const taskArcOutside=[...full.matchAll(/(\d+(?:\.\d+)?)\s*(?:[°]|-?degrees?)(?:\s+(?:gap|holdout|arc))?/gi)].some(m=>Number(m[1])<30||Number(m[1])>170) && /\b(?:gap|arc|holdout)\b/i.test(idea);
    const grouped=/\b(?:clustered|cluster.bootstrap|repeated visits|participant ID|resample participants|resample machines|block bootstrap|within.person)\b/i.test(full);
    const wantsFit=/\b(?:learn|fit|train|estimate)\b[^.!?]{0,48}\b(?:isotonic|platt|recalibration map|calibration map)\b/i.test(idea) && !/\b(?:not|already|externally)\b/i.test(idea);
    const intervalRegression=/\b(?:continuous[^.!?]{0,40}prediction interval|regression prediction interval|conditional coverage)\b/i.test(full);
    const splitPlot=/\b(?:split.plot|whole plots?|restricted randomization|hard.to.change)\b/i.test(full);
    const responseSurface=/\b(?:central composite|axial points?|box.behnken|star distance)\b/i.test(full);
    const dependentAnalog=/\b(?:across (?:three|multiple|different) (?:manufactured )?boards|probe loading|manufacturing spread)\b/i.test(idea) && /\b(?:measured|measurement|boards?)\b/i.test(context);
    const richNeuron=/\b(?:conductance.based|two.compartment|dendrit\w*|nmda|time.varying drive)\b/i.test(context);
    const initialNeuron=/\b(?:initial membrane voltage|initial voltage|initial membrane potential)\b/i.test(idea);
    const chain=/\b(?:markov|transition matrix|row.stochastic|finite.state|stationary distribution|mixing time)\b/i.test(context) ||
      (/\b(?:room|rooms|doorway|doorways)\b/i.test(idea) && /\b(?:each turn|moves|next|long.run)\b/i.test(context) && /\b(?:random|goes to next|probabilit\w*)\b/i.test(context));
    const proof=/\b(?:prove|proof|counterexample|guaranteed|theorem)\b/i.test(idea);
    const continuous=/\b(?:continuous.state|uncountabl\w*|real.valued|ornstein.uhlenbeck|brownian|gaussian innovations)\b/i.test(context);
    const task=/\b(?:task[ -]famil(?:y|ies)|held.out (?:arc|tasks?)|task.dependent|transfer across tasks)\b/i.test(idea);
    const realTasks=/\b(?:real (?:weather )?stations|observed station data|real.world (?:data|tasks)|external task data|external clinical task|patient (?:records|cohorts)|real task family)\b/i.test(context);
    const benchCalibration=/\b(?:brier(?: score)?|log loss|reliability diagram|probability predictions|predicted probabilities|temperature scaling|overconfident|recalibrat\w*)\b/i.test(idea);
    const binaryForecast=/\b(?:forecast\w*|likel\w*|probabilit\w*|chance)\b/i.test(idea) &&
      /\b(?:rain|event|failure|outcome|class|stopp?)\w*\b/i.test(idea) &&
      /\b(?:occur\w*|happen\w*|observed|outcome\w*|stop.no.stop)\b/i.test(context);
    const calibrate=benchCalibration||binaryForecast;
    const metrology=/\b(?:thermocouple|traceable temperature|multimeter|sensor drift|calibrat\w* (?:a |the )?(?:sensor|gauge|meter))\b/i.test(context);
    const lif=/\b(?:integrate.and.fire|lif (?:neuron|model)|spiking neuron (?:model|simulation)|simulat\w* (?:spikes?|firing rate))\b/i.test(context);
    const spikeModel=lif || (/\bspiking neuron\b/i.test(idea) && /\b(?:firing rate|threshold|simulation|model)\b/i.test(idea));
    const recordings=/\b(?:recorded neurons|recorded spikes|neuronal recordings|participants|recorded biological|neural recordings|multielectrode spike trains|recorded trial.level counts)\b/i.test(context);
    const doe=/\b(?:factorial|fractional design|half fraction|quarter fraction|eighth fraction|design of experiments|factor levels|alias chains|orthogonal array)\b/i.test(context) ||
      (/\b(?:combinations?|all settings)\b/i.test(idea) && /\b(?:adjustable|settable|low and high)\b/i.test(idea) && /\b(?:randomiz\w*|controlled)\b/i.test(context));
    const observed=/\b(?:observational|existing records|historical (?:factory|production|settings)|production logs|without intervening|retrospective|no randomiz\w*|not randomized|no random assignment)\b/i.test(context);
    const interaction=/\binteract\w*\b/i.test(idea);
    const hdl=/\b(?:verilog|hdl|rtl)\b/i.test(context);
    const knownDigital=/\b(?:counter|register)\b/i.test(context) && /\b(?:clock|synchronous|posedge|rising.edge)\b/i.test(context);
    const outDigital=/\b(?:mixed.signal|analog cosimulation|vhdl|multiple clocks|asynchronous reset|gate synthesis|fpga programming|latch)\b/i.test(context);
    const circuit=/\b(?:schematic|operating.point|ac analysis|noise analysis|circuit|low.pass|high.pass|resistive divider|voltage divider)\b/i.test(idea) &&
      /\b(?:voltage|gain|dc|frequency|impedance|noise|operating.point|schematic|filter|divider|rc|rlc)\b/i.test(context);
    const outCircuit=/\b(?:full spice|rf transmission.line|s.parameter|switching (?:buck |boost )?converter|stability margin|transistor.level|electromagnetic)\b/i.test(context);
    const proofLink=() => ({...link('markov','A finite example can illustrate or disprove a claim, but the workbench cannot prove a universal statement.','illustration'),prep:/spectral gap/i.test(idea)?'State whether you mean the ordinary or absolute spectral gap. Check reducibility and periodicity separately, and use an analytic argument for a universal claim.':'For convergence, test aperiodicity separately from existence of a stationary distribution. A single counterexample can refute a universal claim.'});
    let next;
    if (chain && continuous) next=stop('No Garden tool handles this continuous state space directly.','Use an analytic or continuous-state simulation approach. If you choose to discretize, justify the grid and check whether the result is sensitive to it.');
    else if (chain && (finiteTooLarge||horizonTooLong)) next=stop('Markov Chains accepts 2 to 100 states and at most 250 steps. The requested run exceeds those limits.','Use a finite-chain solver that can run the full state space and horizon; a shorter trajectory does not answer the stated question.');
    else if (task && taskArcOutside) next=stop('The synthetic Task Family bench accepts a holdout arc of 30 to 170 degrees. It cannot run the requested arc.','Use the same training and test construction in a study that supports your chosen holdout geometry.');
    else if (intervalRegression) next=stop('AI Calibration scores binary events, not coverage of continuous prediction intervals.','Compare observed coverage with nominal coverage by regime and use uncertainty that respects seasonal dependence.');
    else if (responseSurface) next=stop('Experiment Design does not build central composite or other response-surface designs.','Use a response-surface design tool to place axial and center points, then check prediction variance over the required region.');
    else if (metrology) next=stop('This is instrument calibration, not calibration of binary-event probabilities.','Compare readings with a traceable reference at each setting and propagate measurement uncertainty.');
    else if (recordings && !lif) next=stop('A simulated neuron does not analyze recorded spikes or trial-level counts.',/spike.triggered|receptive field/i.test(idea)?'Split by trial, fit the receptive-field model on training trials, and compare held-out prediction against the shuffled-trial baseline.':'Compare rates over matched exposure windows and account for repeated observations within participants or sessions.');
    else if (spikeModel && richNeuron) next=bounded('spiking','The bench illustrates a single deterministic, current-driven neuron, not multicompartment or conductance-based dynamics.','Use a simulator that supports the stated compartments and conductances; compare spike and plateau timing separately.');
    else if (spikeModel && initialNeuron) next=bounded('spiking','The bench starts at the resting potential, so it cannot vary the initial voltage independently.','Use a simulator with independent initial voltage, compare first-spike latency, and retain no-spike traces as censored at the observation limit.');
    else if (calibrate && (grouped||wantsFit)) next=bounded('calibration',grouped?'The lab provides paired point scores, but its row-level bootstrap does not give valid cluster-aware intervals.':'The lab scores supplied probabilities; it does not fit a recalibration map.',grouped?'Keep participant or group IDs and compute the interval in a separate analysis that resamples whole groups.':'Fit the map on the validation split, then export paired predictions on the untouched test split for scoring.');
    else if (doe && splitPlot) next=bounded('experiments','The builder can show treatment combinations, but it does not construct a split-plot randomization or error model.','Plan the whole-plot and subplot assignments explicitly and analyze them with their respective error strata.');
    else if (circuit && dependentAnalog && !outCircuit) next=bounded('circuit','The verification bench can check model versus trace per board. It cannot isolate probe loading or estimate across-board uncertainty.','Compare traces at matched frequencies, vary probe loading in a controlled comparison, and estimate board-level and measurement uncertainty separately.');
    else if (observed && (doe||interaction)) next=stop('A factorial run planner cannot estimate interactions from existing observational records.','Use a model appropriate to the outcome, assess overlap and uncertainty, and do not infer causation from the interaction alone.');
    else if (hdl) next=knownDigital && !outDigital ?
      {mode:'supported',id:'digital',href:'#digital-logic-bench',name:'Digital Logic Bench',reason:'This bench checks clocked behavior for its supported Verilog subset, not all Verilog or analog behavior.',prep:'Bring the module, per-edge stimulus, and expected outputs. Verify reset priority and wraparound on the relevant clock edges.'} :
      stop('The preview cannot reliably match this HDL request to its supported Verilog subset.','Use a simulator that supports your HDL constructs and clocking requirements.');
    else if (task && realTasks) next={...link('task-family','The bench can illustrate a synthetic task split, but cannot evaluate your real task data.','illustration'),prep:'For the real study, hold out entire task groups such as stations or sites, respect time dependence, and compare both models on the same held-out groups.'};
    else if (chain && proof) next=proofLink();
    else {
      const candidates=[chain&&'markov',task&&'task-family',calibrate&&'calibration',spikeModel&&'spiking',doe&&'experiments',circuit&&!outCircuit&&'circuit'].filter(Boolean);
      if (candidates.length>1) next=stop('No single tool covers the whole question. Which analysis is primary?', 'Pick the primary outcome first, then scope the other analysis separately.', 'clarify', candidates.map(id=>link(id)));
      else if (candidates.length===1) next=link(candidates[0]);
      else next=stop(outCircuit?'The preview does not establish support for this circuit analysis.':'No existing Garden tool is a clear fit.','Specify the analysis goal, what data or model you have, and how you will evaluate the answer before selecting a method.');
    }
    if(next.mode==='supported' && next.id==='markov' && /\b(?:mixing|worst.start|total variation|same random doorway)\b/i.test(full)){
      next.prep='Check that the chain has a unique stationary distribution before assessing worst-start mixing. Export the trajectory and find the first row where worst_start_tv meets your threshold within the stated horizon. The bench summary uses 0.25, not your threshold.';
    }
    if(next.mode==='supported' && next.id==='markov' && /\b(?:two|multiple) closed (?:communicating )?classes\b/i.test(full)){
      next.prep='Inspect each closed class and its stationary vector. Report their supports separately instead of treating the chain as having a single global mixing time.';
    }
    if(next.mode==='supported' && next.id==='task-family'){
      next.prep='Use the specified holdout arc and the same train/test split, feature basis and seed for both fits. Compare held-out RMSE in either direction and repeat across seeds before treating the result as robust.';
    }
    if(next.mode==='supported' && next.id==='spiking' && /\b(?:refractory|steady.state)\b/i.test(full)){
      next.prep='Hold drive and other parameters fixed. Compare the steady-state rate or, for a finite measurement window, count exported spikes after the stated startup exclusion and divide by the window duration.';
    }
    if(next.mode==='supported' && next.id==='circuit' && /\b(?:operating.point|loaded|unloaded|divider)\b/i.test(full)){
      next.prep='Run the loaded and unloaded schematics with the same source. Compare output voltages with the unloaded value as the reference and report a signed difference.';
    } else if(next.mode==='supported' && next.id==='circuit' && /\b(?:gain|low.pass|high.pass)\b/i.test(full)){
      next.prep='Set the requested check frequency explicitly rather than rounding to the nearest plotted point. Use the stated gain reference and keep modeled values separate from hardware measurements.';
    }
    if(next.mode==='supported' && next.id==='experiments' && /\b(?:estimable|alias)\b/i.test(full)){
      next.prep='Open the alias chains and locate both named effects. If they share a design column, this fraction cannot estimate them separately without additional assumptions or runs.';
    }
    if(next.mode==='illustration' && ['calibration','experiments','circuit'].includes(next.id)) next.partial=true;
    if(next.mode==='supported' && next.id==='calibration' && /\b(?:B minus A|B − A|paired difference)\b/i.test(full)){
      next.prep='Submit probabilities from both models for the same held-out rows. Check the reported subtraction order and convert to the sign convention you specified. Only use the built-in interval for independent rows.';
    }
    const nextRow=rows.find(row=>row[0]===next.id);
    const originalQuestion=idea.includes('?');
    const brierHypothesis=/^I (?:suspect|expect|think) temperature scaling (?:improves|worsens) Brier score[.!]/i.test(idea) &&
      /\b(?:does it|is that true)\?/i.test(idea) && /same held.out labels/i.test(idea);
    let question=originalQuestion?idea:'Can the following claim be supported or ruled out under the stated conditions? '+idea;
    if (brierHypothesis) question='On the same held-out cases, what is the paired Brier score difference (scaled minus unscaled), and how uncertain is it?';
    const questionDetails=join(brierHypothesis && 'Original hypothesis: '+idea,d.criterion && 'Your decision rule: '+d.criterion);
    const noFit=next.mode==='no-fit'||next.mode==='clarify';
    const evidence=next.id==='digital'?'A module in the supported subset, clock-edge stimulus, expected values, and a saved trace.':
      next.mode==='illustration'?next.prep:
      next.id==='experiments'&&/\balias|\bAB\b.*\bCD\b/i.test(idea)?'The selected generators, defining relation, and alias chains for the named effects. Check which effects share design columns before running the study.':
      nextRow?.[4]||next.prep;
    const test=proof?
      'State what would count as a proof, or give a single counterexample with the disputed hypotheses satisfied. A successful simulation is not proof.':
      next.id==='markov'&&/\b(?:periodic|switches states|alternates)\b/i.test(idea)?
      'Check for a stationary distribution and test convergence from the stated initial distribution separately. Look for nonvanishing distance or repeated oscillations.':
      next.id==='calibration'?
      'Estimate the specified score difference in both directions on the same held-out cases. Report its sign and uncertainty before making a directional claim.':
      'Specify what observation would support the claim, what would count against it, and what would remain inconclusive.';
    const unknowns=join(
      d.data?'Verify that the available data or model covers the intended scope.':'The data, model, or comparison has not been specified.',
      d.criterion?'The stated criterion has not been evaluated.':'Define what result would support the claim and what would count against it.'
    );
    const breakdown=[
      ['Known facts',d.known?'Reported by you; not independently verified: '+d.known:'No facts supplied. Record observations separately from the claim.'],
      ['Assumptions to check',d.assumptions?d.assumptions+'\nState how you would check each assumption.':'No assumptions supplied yet. Identify which measurement, sampling, or model assumptions the analysis relies on.'],
      ['Unknowns',unknowns],
      ['Variables or quantities involved',next.id==='digital'?'Clock edge, reset, enable, register width, expected and observed output.':noFit?'Name the inputs, outcome, units, comparison, and plausible confounders.':nextRow?.[3]||'Name the relevant variables and their units.'],
      ['Testable version of the claim',join(test,d.criterion && 'Your stated rule: '+d.criterion)],
      ['Evidence needed',join(d.data && 'Available, as reported: '+d.data,evidence)],
      ['Main limitations or failure modes',join(d.limits && 'Constraints you listed: '+d.limits,next.mode==='supported'?(nextRow?.[5]||'Unsupported Verilog constructs or stimulus that omits relevant state transitions.'):next.reason)]
    ];
    const abstract=[
      ['Background','Explain the system and why the question matters.'],
      ['Gap','State what prior work or observations do not establish.'],
      ['Research question',question],
      ['Method',join(next.mode==='supported'?'Describe the design, inputs, and comparison you will use in '+next.name+'.':'Describe the method for the actual study. A Garden illustration is not study evidence.',d.data && 'Available, as reported: '+d.data,d.criterion && 'Proposed decision rule: '+d.criterion)],
      ['Evidence/results','Not yet measured. Add results after running the study.'],
      ['Limitations',join('State which constraints affect interpretation or generalization.',d.limits)],
      ['Contribution','Explain what the study could clarify without claiming a result.']
    ];
    return {question,questionDetails,breakdown,abstract,next};
  }
  return {fields,examples,analyze};
});
