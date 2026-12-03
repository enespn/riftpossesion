import { describe, it, expect } from 'vitest';
import { game, readGolden } from './helpers.js';

const m = (champ, crit) => game.matchesCriteria(champ, crit);

describe('matchesCriteria', () => {
  it('unknown champion never matches', () => {
    expect(m('NotAChampion', 'Ionia')).toBe(false);
    expect(m('constructor', 'Ionia')).toBe(false);
  });

  it('region, role, species, gender, range, resource, trait', () => {
    expect(m('Ahri', 'Ionia')).toBe(true);
    expect(m('Ahri', 'Noxus')).toBe(false);
    expect(m('Ahri', 'Mage')).toBe(true);
    expect(m('Ahri', 'Vastaya')).toBe(true);
    expect(m('Ahri', 'Female')).toBe(true);
    expect(m('Ahri', 'Male')).toBe(false);
    expect(m('Ahri', 'Ranged')).toBe(true);
    expect(m('Ahri', 'Melee')).toBe(false);
    expect(m('Ahri', 'Mana')).toBe(true);
    expect(m('Ahri', 'Charm')).toBe(true);
  });

  it('multi-value attributes (regions, species, roles, ranges)', () => {
    // Region = Riot Universe faction plus a sourced second region (Elise: House Kythera of Noxus).
    expect(m('Elise', 'Noxus')).toBe(true);
    expect(m('Elise', 'Demacia')).toBe(false);
    expect(m('Elise', 'Shadow Isles')).toBe(true);
    expect(m('Elise', 'Human')).toBe(true);
    // Species list with two classes (wiki names two current species for Karma)
    expect(m('Karma', 'Human')).toBe(true);
    expect(m('Karma', 'Undead/Spirit')).toBe(true);
    expect(m('Elise', 'Monster/Beast')).toBe(false);
    expect(m('Elise', 'Melee')).toBe(true);
    expect(m('Elise', 'Ranged')).toBe(true);
    expect(m('Kayle', 'Marksman')).toBe(true);
  });

  it('Manaless resource', () => {
    expect(m('Aatrox', 'Manaless')).toBe(true);
    expect(m('Gnar', 'Manaless')).toBe(true);
    expect(m('Aatrox', 'Mana')).toBe(false);
    expect(m('Ahri', 'Manaless')).toBe(false);
    expect(m('Akali', 'Energy')).toBe(true);
    expect(m('Akali', 'Manaless')).toBe(false);
  });

  it('release year ranges, including the 2013/2014 and 2023/2024 edges', () => {
    // Aatrox 2013, Gnar 2014, Kai'Sa 2018, Aphelios 2019, Briar 2023, Ambessa 2024
    expect(m('Aatrox', 'Released 2009-2013')).toBe(true);
    expect(m('Aatrox', 'Released 2014-2018')).toBe(false);
    expect(m('Gnar', 'Released 2009-2013')).toBe(false);
    expect(m('Gnar', 'Released 2014-2018')).toBe(true);
    expect(m("Kai'Sa", 'Released 2014-2018')).toBe(true);
    expect(m("Kai'Sa", 'Released 2019-2023')).toBe(false);
    expect(m('Aphelios', 'Released 2019-2023')).toBe(true);
    expect(m('Briar', 'Released 2019-2023')).toBe(true);
    // "Released 2024+" is year > 2023 (2024 and later); 2023 releases fall under "2019-2023".
    expect(m('Briar', 'Released 2024+')).toBe(false);
    expect(m('Ambessa', 'Released 2024+')).toBe(true);
    expect(m('Ambessa', 'Released 2019-2023')).toBe(false);
  });

  it('skin lines', () => {
    expect(m('Ahri', 'K/DA')).toBe(true);
    expect(m('Yasuo', 'K/DA')).toBe(false);
    expect(m('Seraphine', 'K/DA')).toBe(true);
  });

  it('"True Damage" is both a skin line and a mechanic (either one matches)', () => {
    expect(m('Ekko', 'True Damage')).toBe(true); // skin line only
    expect(m('Ahri', 'True Damage')).toBe(true); // mechanic trait only
  });

  it('matches the golden champion x criterion table', () => {
    const golden = readGolden('matches.json');
    const names = game.pack.criteria.map((c) => c.name);
    const actual = {};
    for (const champ of game.championNames) {
      const hits = names.filter((c) => m(champ, c));
      if (hits.length) actual[champ] = hits;
    }
    expect(actual).toEqual(golden);
  });
});
