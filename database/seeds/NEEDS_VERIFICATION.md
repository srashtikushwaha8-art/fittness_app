# IFCT 2017 values needing verification

The IFCT 2017 compositions table reports values for identified foods per 100 g edible portion. Blank nutrition fields below are intentionally left blank; they are not zeroes or estimates. The seeder rejects these rows until verified values and serving descriptions are entered.

- **oats** — no unambiguous oats entry was found in the IFCT 2017 composition dataset used for this seed; verify the requested product and source.
- **tofu** — no tofu entry was found; IFCT paneer is not a valid substitute.
- **curd** — plain curd is not identified by the requested name in the extracted IFCT food records; verify the matching fermented milk entry and type.
- **fruits** — generic plural category, not one IFCT food; choose a named fruit or define a specific mixture and proportions.
- **vegetables** — generic plural category, not one IFCT food; choose a named vegetable or define a specific mixture and proportions.
- **nuts** — generic category; verify which nut or define the mixture and proportions. The peanuts row separately uses IFCT groundnut.
- **seeds** — generic category; choose a named seed or define a specific mixture and proportions.

Serving basis for populated rows: IFCT values are per 100 g edible portion. The energy column is expressed in kJ and has been converted to kcal (kJ ÷ 4.184). Roti uses 40 g atta as the flour basis; prepared roti nutrients depend on water and preparation. Check this serving interpretation before relying on it.

Source: ICMR-NIN, *Indian Food Composition Tables 2017*, distributed as the IFCT 2017 compositions dataset. See https://www.nin.res.in/ebooks/IFCT2017.pdf and https://github.com/ifct2017/compositions.
oats, tofu, curd: not in IFCT 2017. Values from USDA/packet label (not IFCT). Replace if a better Indian source is found.
All other rows: IFCT 2017 (NIN Hyderabad), per 100 g raw, energy = kJ / 4.184.