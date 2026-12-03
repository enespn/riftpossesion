# Credits and licences for the curation drafts

- **Riot Games Data Dragon** (spell/passive text, patch 16.23.1): official, free CDN. Spell texts quoted in `mechanics.json` are short excerpts (at most 25 words). League of Legends and all champion names, abilities and lore are property of Riot Games, Inc.
- **Riot Universe** (`universe-meeps.leagueoflegends.com` champion JSON; biographies, `races`, faction): official Riot lore site. Quotes in `regions.json` are short excerpts with the source URL.
- **League of Legends Wiki** (`wiki.leagueoflegends.com`, pages `Universe:<Champion>`, infobox fields species / pronoun / region): content licensed **CC BY-SA 3.0** by the wiki contributors. Used here only for the factual fields species, pronoun and region; each record in `species-gender.json` links the page it came from. Any shared or published derivative of that data must keep this attribution and the same licence.
- Requests were sent with the user agent `rift-possession-data-sync`, sequentially with a delay, and cached under `.cache/data/` (not committed).

Rift Possession is not endorsed by Riot Games and does not reflect the views of Riot Games or anyone officially involved in producing or managing Riot Games properties.
