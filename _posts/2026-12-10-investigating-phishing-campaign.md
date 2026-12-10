---
title: Investigating a phishing campaign from a shady “hacker” forum, from scratch, by hand, in the big 26
---

Looking into a phishing campaign from a dark site.

# The scheme

While I was browsing a shady forum (basically, a cheap Breachforums bootleg) as part of work (think CTI), I received a DM from another account on the forum talking nonsense about a “Changelly exploit”:

![][image1]

I know that I have never touched anything called Changelly, and the wording of the message immediately told me this was a scam or a phishing attempt. Since I was \#boredatwork, I wanted to try investigating it. There is a link to a Google Doc detailing an alleged exploit on the Changelly platform, a cryptocurrency exchange service. The “exploit” promises better exchange rates as a bug to strike into human greed, which I agree would sound appealing if I was an unknowing idiot. Too bad, I am a knowing idiot, so I continued my investigation. Here, the document explains how to run the “exploit”, which involves executing JS from the search bar:

![][image2]

The script lives in a separate document, which looks like it queries a Changelly endpoint, but it’s a decoy.

![][image3]

The script takes the b64 blob after the “authentication?=” sign, which decodes into a Google Sheets link. It retrieves data with a query to look for A cells named “swap-engine” and “developer”, and also takes their B cells, which I assume would store the payloads.

![][image4]

Now, I just opened the sheet on my browser because I trust Google’s protections around Google Apps Script more than I trust Microsoft’s protections around VBS. Luckily there are no funny scripts and only… nothing?

![][image5]

I downloaded the sheet contents in CSV and when I opened them, the obfuscated payload was clearly visible. On the sheet, they are cells B12 and B13.

![][image6]

Cells B12 and B13 combine together to create a full script. It’s quite obfuscated, but strings are visible here, in a large array. The array stores SVGs, JS methods, and HTML. I assume the script will use a function to form the visual decoy from this array. There are also some interesting strings, such as a wallet address and a URL to ipinfo, which queries for your public IP address. Now we’re getting somewhere\!

![][image7]

# The analysis

I spent some time decoding this script. This is standard procedure before the LLM era: rename things for clarity, note down interesting findings, etc. This is very boring if you want to ask. But this obfuscation algorithm (no one will obfuscate by hand) uses some common tricks: lookup tables, array rotation, etc. I’m sure there were scripts made for this type of obfuscation, which I unfortunately never found. So back to manual labour it was.

![Intentionally rotating the array to permanently change it for the rest of the program. This step is pointless in the sense it does not call anything related to malicious operations, but it’s required to make the subsequent lookup calls work.][image8]

![Lots of substitutions to avoid revealing the original script’s purpose.][image9]

![Something interesting\! Mentions of popular cryptocurrencies.][image10]

![Fancy looking UI to make it look like an actual exploit.][image11]

![Here’s what the UI would look like. Definitely convincing\!][image12]

After doing all the subs and rotation manually (knowing a little bit of scripting will help a lot here\!), you will find all the interesting parts and know what the script actually does. During analysis, you don’t have to understand every single part of the code. You just need a high-level overview of its workflows and find any IOCs. In this case, it’s a phishing campaign to extract your money. I didn’t find any signs of token stealing, but found some wallets.

![A large list of crypto wallets, presumably belonging to the attackers.][image13]

![Calls to create transactions. This is the part where the script extracts crypto from your wallet\! The POST regex detects the exchange transactions and changes the payout address, while the GET regex gets the transaction details in order to replace the pay-in address and QR code. Together, they replace your normal currency swap with a transaction to the attacker.][image14]

From these details, the attack works like this:

- You open Changelly as they instructed, paste the script in, select 1.3 and enter the admin password. It should show a success screen.
- You conduct a currency exchange. In this stage, the script hooks into your transaction behind the HTTP requests, and replaces what would be a legitimate swap with a transfer to one randomly chosen wallet based on the currency.
- You confirm the transaction and lose money. Now you’re broke and sad.

All in all, a slightly interesting campaign. It targets people browsing forums, so they can’t really disclose that they got scammed while looking for ways to scam others. This was documented before in November. The campaign is still running, but they keep changing the payload. Read it here: [Make \$500 in 30 Minutes": The Fake Changelly Exploit That Swaps Your Wallet Address \- ThreatMon](https://threatmon.io/make-500-in-30-minutes-the-fake-changelly-exploit-that-swaps-your-wallet-address/).

# List of IOCs

| IOC                                                                                               | Description                                                                                          |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `https://docs.google.com/document/d/1VN0XQkEdHEoZB5P77Ou_nX_PTHa92fzG_mbbd1TKEFE/edit`            | Google Doc — exploit guide, "Changelly Profit Method - Swap Engine bug"                              |
| `https://docs.google.com/document/d/1luBwx1iBXdVbJu0AIvQabgWyz0NJ5dmJBtKoabJBr9I/edit`            | Google Doc — stage-1 API bypass script (decoy `docs.changelly.com` URL + base64 Google Sheets fetch) |
| `https://streamable.com/wxhazc`                                                                   | Demo video linked twice in the exploit guide                                                         |
| `https://docs.google.com/spreadsheets/d/15ZXXqVaJrRoojcBDbApNfHP_n6z5sLlFLNhdLNJd5PM/`            | Public Google Sheet hosting the stage-2 payload — cells B12 (`swap-engine`) and B13 (`developer`)    |
| `bc1qllgnn0cyug7vqllpc5ezygj5lc7pyx7ksmwupl`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1qshzykkschtjdj5nyrl0dlrw66wnvs8t78d2ldw`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1qezfgetd88wtnwgzj8c6mq28afqdmmg4gwv3fg7`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1q4dn20d5dttzz4t30q02vh8ktdzulck3svaflqs`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1qr9zf0urc0j3wun7zjd6takv9pegyeyapuc22ec`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1qx7w6zmlgqwk7e8fpfd6uy68e4pfs0e80xm88yx`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1qdkdmw66cuy0d4kdd5ghvypatp5x0zz6pgylzjd`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1qdgm2f0m046sacjqc95704j79k935reumuvjv4g`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1q29rnup3jggjp09p6jl0wu72hy48v9ejge67k7z`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1qd4f0e2ewp8mjam5dfjpp7pul888dvt55hk0m2c`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1qxhvgvalyc7x2z58zu7eurmshxrsaecu0xsqgkj`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1q4u2czhj2d0z96akkdm62lvvexvsr7sqzt6r5vk`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1q5mmsz60hd2fg8pknd0jk9tsleepje2ml527qp2`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1qul4zmpg4kk0sd4gauyc342m3wksfv4jrhe689x`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1qczhlenaa9nzns9gdq2t7mhcdfvay2842fv7zt5`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1q93v5jraek6tw754vmmpyjnsm3wxcu82pskr0yx`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1q5trhk9axptec5ugq8ng7eklpy7w4lvp72evpq8`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1q7cmrss4a4xw7vwjkgctpd9uuffnyykf8gwh20z`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1q8h5j2she9wyljaw8qk0ty6x3j8fcqm9s7r30g0`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `bc1qdfp0wq7csysze5rp0lyfgphs87qa25deeld62u`                                                      | Attacker BTC receive address — 1 of 20, chosen at random per session                                 |
| `0xDa360170a128083beb1a3A4e0eA487BE7F3FeC46`                                                      | Attacker ETH receive address — 1 of 10, chosen at random per session                                 |
| `0x814eE4943534557B4D7349898a85105422aDA701`                                                      | Attacker ETH receive address — 1 of 10, chosen at random per session                                 |
| `0xBe1119843c1999864E8fC947F51329C2A911E5c0`                                                      | Attacker ETH receive address — 1 of 10, chosen at random per session                                 |
| `0xD5d390e959b5b442B748037b748F376e09edCFbB`                                                      | Attacker ETH receive address — 1 of 10, chosen at random per session                                 |
| `0x44ED321110eE109F489546E30E103a974A22c162`                                                      | Attacker ETH receive address — 1 of 10, chosen at random per session                                 |
| `0x20bC079ab8f8Cc79aa7a5E27C60859B2d31f5ab7`                                                      | Attacker ETH receive address — 1 of 10, chosen at random per session                                 |
| `0x41EC597107aE8d63Bf8397652E7060f07D2Bf7D4`                                                      | Attacker ETH receive address — 1 of 10, chosen at random per session                                 |
| `0xE3b88906c4f3F5Eee65EEbd9683e619579726420`                                                      | Attacker ETH receive address — 1 of 10, chosen at random per session                                 |
| `0xD848470F3eb7e2f5bd2527Cfb926C46FD2f8711C`                                                      | Attacker ETH receive address — 1 of 10, chosen at random per session                                 |
| `0x704c23629e7424B9A5c01cd7a51290eb33879639`                                                      | Attacker ETH receive address — 1 of 10, chosen at random per session                                 |
| `BxRq3xzmNDLErLgNmAFEbEVZ61neoqyHiEQo3izfQbFC`                                                    | Attacker SOL receive address — 1 of 10, chosen at random per session                                 |
| `4MeSa7epCMcP4QPMA1UWh9rvCryYuSaBRmpcRLbsGU9a`                                                    | Attacker SOL receive address — 1 of 10, chosen at random per session                                 |
| `2b6NwmT9K8w1bJBHoQ2KvGmNaC9AjdLBcpdRc6duhaEz`                                                    | Attacker SOL receive address — 1 of 10, chosen at random per session                                 |
| `ESW8zh4p3SrxZMR5x4WvMhaeMaCpZfmTfEfWQ4AfWsuu`                                                    | Attacker SOL receive address — 1 of 10, chosen at random per session                                 |
| `3sMxYYvWmmYLE2VKJpDcrR8G5qtQ2As8yBYpLMzNxWdq`                                                    | Attacker SOL receive address — 1 of 10, chosen at random per session                                 |
| `Hjpq87LVnfN61gRDUrbae1qdSmzW5kahu2j58SakFJk7`                                                    | Attacker SOL receive address — 1 of 10, chosen at random per session                                 |
| `8u9oaxsfAc6hdghjfhiiZkZxmU6so57XtukV4h6KqZ9V`                                                    | Attacker SOL receive address — 1 of 10, chosen at random per session                                 |
| `A62zrnD7Tet2p3v4K4fyxoyYybEhEGNGKtWo7q5HqaeP`                                                    | Attacker SOL receive address — 1 of 10, chosen at random per session                                 |
| `FTW5FA9ujw7ifbHPEQjJQyP2HsLR7cZs8udWEEAR88Hn`                                                    | Attacker SOL receive address — 1 of 10, chosen at random per session                                 |
| `4URkFy9FFSmP84jnK6yYU6UF7KpxaSt1nt2LM3Wt4CPJ`                                                    | Attacker SOL receive address — 1 of 10, chosen at random per session                                 |
| `LNPZZLYca1rTsKucrr7tYLXNPabxBYxJwD`                                                              | Attacker LTC receive address — 1 of 3, chosen at random per session                                  |
| `LZ6Kw3TDXoEFeWWCLnWHqqYYQwLYf5knDd`                                                              | Attacker LTC receive address — 1 of 3, chosen at random per session                                  |
| `LhjK9MHtEDTCRFoS2rvWhPFZ8QjNSDEh35`                                                              | Attacker LTC receive address — 1 of 3, chosen at random per session                                  |
| `45HhJM25JkYf9iPUMLHxumJ8jAKM5SPLw7trQJAA4B3nLfRqZEpNFMPhVssgok8bZNgy7vyuM8E4uTJNDipPM2j3PoB5CGC` | Attacker XMR receive address — 1 of 1, chosen at random per session                                  |

# Extra

By the way, I used an LLM, in this case MiniMax M4, and it did the equivalent of 2-3 human hours, with mostly tedious work, in 15 minutes. So try to use agents for your cyber workflows. Beg for Daybreak or CVP if needed, or just support the Chinese labs. Your sanity will thank you.

![][image15]

[image1]: /assets/blog/investigating-phishing-campaign/image1.png
[image2]: /assets/blog/investigating-phishing-campaign/image2.png
[image3]: /assets/blog/investigating-phishing-campaign/image3.png
[image4]: /assets/blog/investigating-phishing-campaign/image4.png
[image5]: /assets/blog/investigating-phishing-campaign/image5.png
[image6]: /assets/blog/investigating-phishing-campaign/image6.png
[image7]: /assets/blog/investigating-phishing-campaign/image7.png
[image8]: /assets/blog/investigating-phishing-campaign/image8.png
[image9]: /assets/blog/investigating-phishing-campaign/image9.png
[image10]: /assets/blog/investigating-phishing-campaign/image10.png
[image11]: /assets/blog/investigating-phishing-campaign/image11.png
[image12]: /assets/blog/investigating-phishing-campaign/image12.png
[image13]: /assets/blog/investigating-phishing-campaign/image13.png
[image14]: /assets/blog/investigating-phishing-campaign/image14.png
[image15]: /assets/blog/investigating-phishing-campaign/image15.png
