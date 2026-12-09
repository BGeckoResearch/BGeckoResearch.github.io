((root, factory) => {
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.GardenResearchInterview=api;
})(globalThis, () => {
  'use strict';
  const refs={
    paper:{title:'Hashimoto, Wang & Matsui (2022), C*-algebra Net',href:'https://proceedings.mlr.press/v162/hashimoto22a.html'},
    phd:{title:'University of Bristol: doctoral research proposal guidance',href:'https://www.bristol.ac.uk/spais/postgraduate-research/how-to-apply/phd-proposal/'},
    qualitative:{title:'NICE: conducting qualitative research',href:'https://www.nice.org.uk/corporate/ecd9/chapter/appendix-4-conduct-of-qualitative-research-studies'}
  };
  const goals={
    reproduce:'Reproduce a published result',
    test:'Test or compare an idea',
    understand:'Understand experiences or a process',
    build:'Build and verify an artifact',
    theory:'Prove, explain, or find a counterexample',
    explore:'I’m not sure yet'
  };
  const routes={
    reproduce:['Published benchmark','Check a derivation'],
    test:['Controlled experiment or simulation','Analyze existing observations'],
    understand:['Interviews','Observation','Documents or existing accounts'],
    build:['Verify against a reference','Compare with a simpler implementation'],
    theory:['Construct a proof','Search for a counterexample'],
    explore:['Map prior work and choose a goal']
  };
  const routesCopy={
    'Published benchmark':['Recover the paper’s inputs, implementation and metric. Run one reference case and compare within a tolerance justified by the implementation and numerical precision.','Freeze the settings, code version, data split and seeds. Document deviations even if the results agree.'],
    'Check a derivation':['Select one equation and reproduce it independently under the stated assumptions. Check dimensions, limiting cases, and a simple worked example.','Record the exact equation, definitions and conditions. Trace any mismatch before extending the result.'],
    'Controlled experiment or simulation':['Compare with a meaningful baseline while holding other inputs fixed. Run a small pilot to verify the measurement and decide whether repeats are needed.','Specify the outcome, comparison, settings, and what would count against the expected effect. Check whether the result holds across justified settings or seeds.'],
    'Analyze existing observations':['Define the unit of analysis, comparison groups, and how records were generated. Check missingness, overlap, and dependence before choosing an analysis.','Report the observed association and its uncertainty. A credible causal claim needs a separate identification argument.'],
    Interviews:['Recruit purposefully across experiences relevant to the question. Pilot a neutral prompt such as “Walk me through the last time this happened.”','Keep a record of how interpretations arise from accounts. Look for examples that challenge your reading and note how your role might influence it.'],
    Observation:['Define where and when to observe. Pilot a short session and keep descriptive field notes separate from your interpretations.','Compare contrasting episodes or settings. Record how access or your presence could affect what was observed.'],
    'Documents or existing accounts':['Define how documents will be selected, whose accounts they reflect, and whose experiences they omit. Pilot the analysis on contrasting records.','Keep a record of source provenance and how interpretations were made. Look for contradictory material instead of treating frequency as prevalence.'],
    'Verify against a reference':['Specify the inputs, outputs, and invariants of a minimal implementation. Compare with an independent calculation or published reference on a small example.','Choose tests that can fail, including boundary cases. Keep correctness separate from runtime and usefulness.'],
    'Compare with a simpler implementation':['Build the smallest prototype and compare it with a simpler reference under the same inputs. Check correctness before interpreting timing or cost.','Keep requirements, resources and evaluation conditions fixed. Record tradeoffs rather than treating speed as the only criterion.'],
    'Construct a proof':['State the claim with all quantifiers and assumptions. Reduce it to a tractable lemma and test a boundary case before committing to the proof strategy.','Label open steps. Numerical examples can expose a mistake but do not prove a universal claim.'],
    'Search for a counterexample':['Keep all assumptions explicit. Search the smallest admissible cases for one that violates the exact conclusion, then verify it analytically.','Do not treat failure to find a counterexample as proof.'],
    'Map prior work and choose a goal':['Find one primary source, record what it actually established, and write two ways of narrowing your question. Choose the one you can answer with evidence you can obtain.','Coverage has not been checked. Do not claim novelty or choose a tool until you know what would answer the question.']
  };
  const fields=['topic','goal','subject','setting','source','known','gap','method','available','credible','limits'];
  const norm=v=>String(v??'').trim().slice(0,1400);
  function profile(s) {
    const x=norm(s);
    return /(?:c\s*\*|c∗|c.star)[ -]*algebra|hashimoto.{0,45}algebra|hashimoto22a/i.test(x) &&
      /(?:net\b|nets\b|network|hashimoto)/i.test(x) && !/noncommutative|quantum circuit/i.test(x) ? 'hashimoto22' : '';
  }
  const prompts={
    reproduce:['Which result will you reproduce?','What exact setup or section will you use?'],
    test:['What are you comparing or changing?','What system, dataset, or task family will you use?'],
    understand:['Whose experience or which documents will you study?','What experience or process will you focus on?'],
    build:['What artifact will you build?','What requirement or setting will it serve?'],
    theory:['What statement or property will you examine?','Under what assumptions or on what class of objects?'],
    explore:['What part of this topic interests you most?','What setting or example can you bound it to?']
  };
  const examples={
    calibration:{
      title:'Compare classifier calibration',
      topic:'Our classifier assigns a probability to each event. Does recalibrating those probabilities help on cases it has never seen?',
      goal:'test',
      subject:'raw versus temperature-scaled probability predictions from the same binary classifier',
      setting:'a held-out test split from one dataset, using a separate split to fit the temperature',
      source:'Study notes for this example: document the base model, the data split, and how temperature scaling is fitted before opening the test split.',
      known:'Temperature scaling changes the predicted probabilities without changing the underlying classifier. Its effect on this dataset has not been measured.',
      gap:'Whether temperature scaling improves, worsens, or leaves calibration effectively unchanged on the locked test split.',
      method:'Controlled experiment or simulation',
      available:'Paired raw and scaled probabilities and true labels for the same held-out cases. Study setup only; no results supplied.',
      credible:'Compare the Brier score and log loss on the same cases. Use a paired bootstrap for uncertainty and check the reliability plot for localized miscalibration.',
      limits:'One dataset and one split. Sparse bins can be noisy. The Garden compares supplied probabilities; fit the scaler separately, and use a group-aware interval if cases are dependent.'
    },
    qualitative:{
      title:'Study how lab instructors respond',
      topic:'When a student gets stuck in an introductory lab, why do some instructors show the next step while others ask a guiding question?',
      goal:'understand',
      subject:'first-semester graduate teaching assistants',
      setting:'their decisions to demonstrate or ask a guiding question when students get stuck in introductory labs',
      source:'Prior work to check: primary studies of teaching-assistant decision-making in introductory labs. Record what each study was able to observe or ask about.',
      known:'In this scenario, the study team can request recruitment access in two introductory lab sections. No interviews have been conducted.',
      gap:'How assistants explain decisions in specific incidents, including cases where they changed their approach mid-interaction.',
      method:'Interviews',
      available:'With approval and consent, recruit across lab sections and levels of prior teaching experience. Ask about recent incidents without collecting names of students.',
      credible:'Ask assistants to describe one episode of each approach. Compare recurring explanations with exceptions and keep a record of how interpretations were made.',
      limits:'One institution. Recall and social desirability may shape reports. Interviews describe accounts of decisions, not the prevalence of each teaching behavior.'
    }
  };
  function suggest(key, goal) {
    if(key!=='hashimoto22') return null;
    return ({
      reproduce:{subject:'the function-valued linear regression illustration in Appendix C',setting:'three task settings in a one-dimensional regression example',source:'Hashimoto, Wang & Matsui (2022), Appendix C',
        gap:'How the function-valued formulation behaves in a minimal reproducible example.'},
      test:{subject:'a smoothness penalty versus a matched unpenalized readout',setting:'a synthetic family of related regression tasks with a held-out arc',source:'Hashimoto, Wang & Matsui (2022), Appendix C',
        gap:'Whether smoothing reduces held-out error when the task family changes sharply near the gap.'},
      build:{subject:'a minimal function-valued linear regression model',setting:'the Appendix C example, using a finite basis and an independent numerical reference',source:'Hashimoto, Wang & Matsui (2022), Appendix C',
        gap:'Whether a minimal implementation satisfies the stated operations and reproduces a reference prediction.'},
      theory:{subject:'whether a chosen finite function basis is closed under pointwise multiplication',setting:'a finite Fourier basis in the commutative setting of the 2022 paper',source:'Hashimoto, Wang & Matsui (2022), Example 3.4',
        gap:'How restricting functions to a finite basis affects algebraic closure.'}
    })[goal]||null;
  }
  const draftFormat='bgecko-research-design';
  function readDraft(file){
    if(file?.format!==draftFormat||file.version!==1||!file.answers||typeof file.answers!=='object'){
      throw Error('Choose a Research Design draft saved by this preview.');
    }
    if(fields.some(k=>typeof file.answers[k]!=='string'||file.answers[k].length>1400)||
       typeof file.question!=='string'||file.question.length>2400||![0,1,2,3].includes(file.stage)){
      throw Error('The draft is incomplete or contains invalid fields.');
    }
    const answers=Object.fromEntries(fields.map(k=>[k,norm(file.answers[k])]));
    if((answers.goal&&!Object.hasOwn(goals,answers.goal))||
       (answers.method&&!(routes[answers.goal]||[]).includes(answers.method))){
      throw Error('The draft has an unsupported aim or method.');
    }
    const max=!answers.topic||!answers.goal?0:!answers.subject||!answers.setting?1:!answers.method?2:3;
    const curated=file.curated===profile(answers.topic)?file.curated:'';
    return {format:draftFormat,version:1,answers,stage:Math.min(file.stage,max),question:file.question.trim(),curated:curated||''};
  }
  function makeDraft(answers, stage, question='', curated=''){
    return readDraft({format:draftFormat,version:1,answers,stage,question,curated});
  }
  function build(input, fit) {
    const d=Object.fromEntries(fields.map(k=>[k,norm(input?.[k])]));
    if(!d.topic||!goals[d.goal]||!d.subject||!d.setting||!routes[d.goal].includes(d.method)) return null;
    const curated=input?.curated===profile(d.topic)&&Boolean(input.curated)?suggest(input.curated,d.goal):null;
    const chosen=curated&&d.subject===curated.subject&&d.setting===curated.setting;
    const question={
      reproduce:'Can we reproduce '+d.subject+' using '+d.setting+'?',
      test:'What differences are observed when comparing '+d.subject+' in '+d.setting+'?',
      understand:'How do '+d.subject+' describe '+d.setting+'?',
      build:'Can we implement and verify '+d.subject+' for '+d.setting+'?',
      theory:'Under these conditions, can we establish or refute '+d.subject+'? Conditions: '+d.setting,
      explore:'What is the most tractable open question about '+d.subject+' in '+d.setting+'?'
    }[d.goal];
    let draft=question;
    if(d.goal==='understand'&&d.method==='Documents or existing accounts')draft='How do accounts from '+d.subject+' describe '+d.setting+'?';
    if(d.goal==='understand'&&d.method==='Observation')draft='How does '+d.setting+' unfold in practice among '+d.subject+'?';
    let [pilot,quality]=routesCopy[d.method];
    let alternative={
      reproduce:'If exact replication is blocked by missing inputs, label the smaller run as a reconstruction and report what differs.',
      test:'If no controlled comparison is feasible, start with a descriptive or observational analysis and narrow the claim.',
      understand:'If the question concerns what people do rather than how they describe it, consider observation. If access is limited, analyze a bounded document collection and narrow the claim.',
      build:'If a full prototype is too costly, verify one component against a reference before integrating the system.',
      theory:'If proof stalls, test a simpler class of cases or search for a counterexample to a proposed lemma.',
      explore:'Compare the effort, evidence access and value of each candidate with a supervisor or domain peer.'
    }[d.goal];
    const bibliography=[];
    let next=null;
    if(chosen){
      bibliography.push(refs.paper);
      if(d.goal==='test'&&d.method==='Controlled experiment or simulation'){
        draft='On a synthetic family of related regression tasks, how does a smoothness penalty change held-out arc RMSE relative to ridge alone with the same feature basis?';
        pilot='Use the same data, feature basis, holdout arc and seed for both fits. Compare signed RMSE, then repeat across seeds and include a sharp change near the held-out arc.';
        quality='A lower or higher RMSE can be informative. This isolates a smoothness penalty on a readout; it does not test whether the full C*-algebra network is better.';
        next={mode:'illustration',name:'Continuous Task Family',href:'#task-family',reason:'Run the bounded synthetic comparison, not an end-to-end replication of the paper.'};
      }
      if(d.goal==='reproduce'){pilot='Use Appendix C to write the separate scalar regressions and the task-indexed coefficient functions. Compare predictions at the same task points before adding new assumptions.';}
      if(d.goal==='build'){pilot='Define the finite basis, evaluation points, and multiplication rules. Implement one task-indexed readout and compare its predictions with an independently computed reference.';}
      if(d.goal==='theory'){pilot='Write the product of two basis functions near the truncation boundary. Check whether the result lies in the selected span, and distinguish exact closure from projection back into the basis.';}
    }
    if(d.goal==='understand') bibliography.push(refs.qualitative);
    if(!next&&typeof fit==='function'&&d.goal==='test'&&d.method==='Controlled experiment or simulation'){
      const n=fit({idea:d.subject+' '+d.setting,data:d.available,criterion:d.credible,limits:d.limits})?.next;
      if(n?.href)next={mode:n.mode,name:n.name,href:n.href,reason:n.reason+' '+n.prep};
    }
    let handoff='';
    if(next?.href==='#calibration'){
      draft='On the same held-out cases, how do '+d.subject+' compare on the prespecified scoring rule?';
      pilot='Before opening the test split, freeze both predictors and the primary scoring rule. Export paired probabilities and labels for the same cases. Calculate the score difference in a stated direction and check the reliability plot and bin counts.';
      handoff='Bring one CSV with probability A, observed label (0 or 1), and probability B for the same held-out cases. Fit any recalibration outside the Garden on separate data. Save the bin count and bootstrap seed with the run.';
    }else if(next){
      handoff=next.reason;
    }
    const ethics=d.goal==='understand'&&d.method!=='Documents or existing accounts'
      ?'Check institutional approval requirements, consent, privacy and who can be recruited before collecting any participant data.'
      : 'Confirm that you have permission to use the materials or data and that the work fits your time and resources.';
    return {goal:goals[d.goal],question:draft,topic:d.topic,source:d.source,known:d.known,gap:d.gap,method:d.method,available:d.available,credible:d.credible,limits:d.limits,
      pilot,quality,alternative,ethics,next,handoff,bibliography,
      gapStatus:d.gap?'Working gap, not verified against the literature.':'No gap stated yet. Read the nearest prior work before claiming a contribution.',
      sourceStatus:d.source?'Source supplied or suggested. Verify the relevant passage and nearby work.':'Start with a primary paper or source and record what it actually established.',
      revise:'After the pilot, revisit the question if the evidence is inaccessible, the comparison is unfair, or the method cannot distinguish plausible interpretations. Report null, mixed or contrary evidence where applicable.'};
  }
  return {refs,goals,routes,profile,prompts,examples,suggest,build,makeDraft,readDraft};
});
