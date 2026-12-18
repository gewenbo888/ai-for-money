module.exports = [
  {
    slug:"research-brief", name:"Research briefs", template:"research",
    title:"How to write a research brief with verifiable sources",
    summary:"Help a reader trace each recommendation to evidence. Use AI for Money to organize the question, findings, sources and next steps, then download Markdown or print to PDF.",
    steps:[
      ["Name the decision and the reader","Narrow “research meeting tools” to “Should a team hosting two external calls a week upgrade its plan?” Agree on participant count, duration and budget before comparing options."],
      ["Verify each claim","Ask AI for questions to investigate, then read the original provider documentation. Record the date, region and limits. Add one HTTPS source per line and label any gaps."],
      ["Make a conditional recommendation","If the free plan covers the required duration, suggest a one-week trial. If recording costs extra, list the price to verify. Separate observations from judgments."]
    ],
    check:"Pick a conclusion and check the linked source. Select “Save and download Markdown” to keep a project version. Printing a PDF alone does not attach an output."
  },
  {
    slug:"offline-tool", name:"Offline tools", template:"tool",
    title:"How to build and test an offline HTML tool",
    summary:"Choose a list cleaner or character counter in AI for Money. Package an offline HTML file with instructions and test notes that another person can follow.",
    steps:[
      ["Agree on the rule","For a list cleaner, enter one item per line. Trim outer spaces, remove blanks and keep the first occurrence of each item. Specify that case matters."],
      ["Test with a small example","Enter Lime, Mint and Lime on separate lines. Expect two lines, Lime and Mint. Repeat with A and a. Both entries should remain."],
      ["Try it offline","Save and unzip the package. Disconnect from the network, open the HTML file in a browser and process a new list without returning to the editor."]
    ],
    check:"Ask someone to use only the included instructions. Record the browser, input, expected output and actual result. Cover blank lines, duplicates and case differences."
  },
  {
    slug:"brand-video", name:"Brand videos", template:"short",
    title:"How to make a brand video in BlueFruit and deliver SRT captions",
    summary:"Send a brief from AI for Money to BlueFruit and retrieve the video and SRT captions in the original project. Automatic recovery requires the same device and browser with storage retained for both sites.",
    steps:[
      ["Write a three-shot brief","Introduce a bookshop with a storefront shot, a selection of books and directions for visitors. Write a short caption for each shot and check the rights to your visuals."],
      ["Produce the video in BlueFruit","Open BlueFruit from the original project and confirm receipt of the brief. Check aspect ratio, assets and caption timing. Keep BlueFruit running during rendering. If recovery is unavailable, keep the original tab open too."],
      ["Return to the original project","Once BlueFruit confirms the save, open the original short from My projects. Creating a second project with the same name will not retrieve the files. Check that the video and captions both appear."]
    ],
    check:"Watch the whole cut and load the SRT in a player that supports external subtitles. Check the opening, ending and each transition, then download both files for backup."
  }
];
