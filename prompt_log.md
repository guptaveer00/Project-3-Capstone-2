Prompt log

OpenAI Codex desktop

1. Read the full project instructions I attached. Give me a checklist of what I need to build, test, and submit. Tell me what the oral exam expects me to explain.

2. Brainstorm four workout-related projects I could finish in about ten hours. For each, tell me what the user would do, which technical requirements it meets, and what might take longer than expected. Don’t write code yet.

3. I wanna do Next Set, a workout tracker that recommends a weight for the next session. Help me define a version that lets me log a workout, see my progress, and understand the recommendation.

4. Sketch the data flow from clicking Save session to seeing an updated recommendation. Explain what belongs in the browser, what belongs in the Node backend, and what SQLite needs to store.

5. Help me decide the progression rules before coding. For three sets of 8–10 reps, walk through 10/10/10, 10/10/9, 8/8/7, two working sets plus a warm-up, and three sets at different weights. Ask me to decide any ambiguous cases.

6. Implement the rules we agreed on in `recommend(session, plan)`. Have it return both a suggested weight and a reason. Keep the function independent of the browser and database so I can test it on its own.

7. Trace `recommend` by hand for 135 lb with reps of 10, 10, and 9. Show me which branches it takes. Then give me a different example to trace myself and wait for my answer.

8. Add meaningful tests for when the weight increases, when it stays the same, and when a warm-up is logged alongside only two working sets. Check the explanation where two different rules could return the same weight.

9. Build the smallest version of the API and SQLite database that can save a bench press session and read it back. Show me how to verify that the saved session survives a local server restart.

10. Build the workout logger. Let me choose an exercise, enter a date, add sets with weight and reps, mark warm-ups, and edit a saved session. If saving fails, keep the values I typed so I can fix them.

11. Add a sample workspace with realistic workout history so a first-time visitor can try the app. Make sure workouts I save there don’t appear in My training. Show me how to test that the histories stay separate.

12. Add a progress chart with a selector for estimated one-rep max, working volume, and best-set weight. Explain how each metric is calculated and leave warm-up sets out of those calculations.

13. Make each chart point open the corresponding session’s details. Match by session ID so two workouts on the same date still open the right sets. Give me a way to do the same thing from the keyboard.

14. Let me change the minimum reps, maximum reps, number of planned sets, and weight increment for each exercise. Test what happens when I enter a maximum below the minimum.

15. Review the full app for edge cases. Try an impossible date, a blank set, a session with only warm-ups, two sessions on the same day, and a server error during save. Report what you actually checked and wait before changing any product behavior.

16. Set up GitHub Actions to run the tests on every push. After we push, verify that the passing run belongs to the latest commit.

17. Configure deployment on Render using one Free web service, heres the link: ** . Explain what happens to the SQLite data when the hosted service restarts. Once it’s deployed, verify the public dashboard and sample-history API.
