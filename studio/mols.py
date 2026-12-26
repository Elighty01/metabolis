# id | name | neutral formula | group | SMILES | why it matters
M='''
glucose|Glucose|C6H12O6|sugar|C([C@@H]1[C@H]([C@@H]([C@H]([C@@H](O1)O)O)O)O)O|The fuel every cell can burn. In this chair every bulky group sits outward, which is why nature settled on it.
galactose|Galactose|C6H12O6|sugar|C([C@@H]1[C@@H]([C@@H]([C@H]([C@@H](O1)O)O)O)O)O|Glucose with one OH flipped at carbon 4. That single flip is the whole story of galactosaemia.
fructose|Fructose|C6H12O6|sugar|C([C@@H]1[C@H]([C@@H]([C@](O1)(CO)O)O)O)O|Fruit sugar. It enters glycolysis below PFK-1, so the liver cannot refuse it.
lactose|Lactose|C12H22O11|sugar|C([C@@H]1[C@@H]([C@@H]([C@H]([C@@H](O1)O[C@@H]2[C@H](O[C@H]([C@@H]([C@H]2O)O)O)CO)O)O)O)O|Milk sugar: galactose joined to glucose. Without lactase it feeds gut bacteria instead of you.
sucrose|Sucrose|C12H22O11|sugar|C([C@@H]1[C@H]([C@@H]([C@H]([C@H](O1)O[C@]2([C@H]([C@@H]([C@H](O2)CO)O)O)CO)O)O)O)O|Table sugar: glucose joined to fructose, with no reducing end.
g6p|Glucose 6-phosphate|C6H13O9P|sugar|C([C@@H]1[C@H]([C@@H]([C@H]([C@@H](O1)O)O)O)O)OP(=O)(O)O|The crossroads. From here glucose can be burned, stored as glycogen, or sent down the pentose pathway.
g1p|Glucose 1-phosphate|C6H13O9P|sugar|C([C@@H]1[C@H]([C@@H]([C@H]([C@H](O1)OP(=O)(O)O)O)O)O)O|What glycogen phosphorylase clips off glycogen.
udpglc|UDP-glucose|C15H24N2O17P2|sugar|C1=CN(C(=O)NC1=O)[C@H]2[C@@H]([C@@H]([C@H](O2)COP(=O)(O)OP(=O)(O)O[C@@H]3[C@@H]([C@H]([C@@H]([C@H](O3)CO)O)O)O)O)O|Activated glucose, ready to be added to a glycogen chain.
f6p|Fructose 6-phosphate|C6H13O9P|sugar|C([C@@H]1[C@H]([C@@H]([C@](O1)(CO)O)O)O)OP(=O)(O)O|The substrate waiting at the PFK-1 gate.
f16bp|Fructose 1,6-bisphosphate|C6H14O12P2|sugar|C([C@@H]1[C@H]([C@@H]([C@](O1)(COP(=O)(O)O)O)O)O)OP(=O)(O)O|Committed. Once PFK-1 makes this, the sugar is going down glycolysis.
f26bp|Fructose 2,6-bisphosphate|C6H14O12P2|sugar|C([C@@H]1[C@H]([C@@H]([C@](O1)(CO)OP(=O)(O)O)O)O)OP(=O)(O)O|Not a fuel but a message. Insulin raises it, glucagon lowers it, and PFK-1 obeys it.
dhap|Dihydroxyacetone phosphate|C3H7O6P|sugar|C(C(=O)COP(=O)(O)O)O|Half of a split hexose. It also becomes the glycerol backbone of fat.
gap|Glyceraldehyde 3-phosphate|C3H7O6P|sugar|C([C@H](C=O)O)OP(=O)(O)O|The other half, and the one that gets oxidised to make NADH.
bpg13|1,3-Bisphosphoglycerate|C3H8O10P2|sugar|C([C@H](C(=O)OP(=O)(O)O)O)OP(=O)(O)O|Carries a phosphate so unstable that it can hand it to ADP.
bpg23|2,3-Bisphosphoglycerate|C3H8O10P2|sugar|C([C@H](C(=O)O)OP(=O)(O)O)OP(=O)(O)O|The red cell's oxygen negotiator. It wedges haemoglobin open in the T state.
pg3|3-Phosphoglycerate|C3H7O7P|sugar|C([C@H](C(=O)O)O)OP(=O)(O)O|Also the starting point for making serine.
pg2|2-Phosphoglycerate|C3H7O7P|sugar|C([C@H](C(=O)O)OP(=O)(O)O)O|Enolase pulls water out of this. Fluoride stops it, which is why glucose tubes contain fluoride.
pep|Phosphoenolpyruvate|C3H5O6P|sugar|C=C(C(=O)O)OP(=O)(O)O|The highest-energy phosphate in the cell, worth about -62 kJ/mol.
pyruvate|Pyruvate|C3H4O3|energy|CC(=O)C(=O)O|The end of glycolysis and a five-way junction: lactate, acetyl-CoA, oxaloacetate, alanine or, in yeast, ethanol.
lactate|L-Lactate|C3H6O3|energy|C[C@@H](C(=O)O)O|How muscle and red cells recycle NAD+ without oxygen.
sixpg|6-Phosphogluconate|C6H13O10P|sugar|C([C@H]([C@H]([C@@H]([C@H](C(=O)O)O)O)O)O)OP(=O)(O)O|Its oxidation gives NADPH, the red cell's shield.
r5p|Ribose 5-phosphate|C5H11O8P|sugar|C([C@@H]1[C@H]([C@H]([C@@H](O1)O)O)O)OP(=O)(O)O|The sugar in every nucleotide you own.
sorbitol|Sorbitol|C6H14O6|sugar|C([C@H]([C@H]([C@@H]([C@H](CO)O)O)O)O)O|Trapped inside the lens in diabetes, it draws in water and clouds the eye.
acetylcoa|Acetyl-CoA|C23H38N7O17P3S|energy|CC(=O)SCCNC(=O)CCNC(=O)[C@@H](C(C)(C)COP(=O)(O)OP(=O)(O)OC[C@@H]1[C@H]([C@H]([C@@H](O1)N2C=NC3=C(N=CN=C32)N)O)OP(=O)(O)O)O|Two carbons on a very large handle. Sugar, fat and protein all meet here.
citrate|Citrate|C6H8O7|energy|C(C(=O)O)C(CC(=O)O)(C(=O)O)O|First product of the cycle. It also brakes PFK-1 and starts fat synthesis.
isocitrate|Isocitrate|C6H8O7|energy|C([C@@H]([C@H](C(=O)O)O)C(=O)O)C(=O)O|Citrate with its OH moved so that it can be oxidised.
akg|Alpha-ketoglutarate|C5H6O5|energy|C(CC(=O)O)C(=O)C(=O)O|The cell's nitrogen collector: add an amino group and it becomes glutamate.
succcoa|Succinyl-CoA|C25H40N7O19P3S|energy|CC(C)(COP(=O)(O)OP(=O)(O)OC[C@@H]1[C@H]([C@H]([C@@H](O1)N2C=NC3=C(N=CN=C32)N)O)OP(=O)(O)O)[C@H](C(=O)NCCC(=O)NCCSC(=O)CCC(=O)O)O|Makes GTP in the cycle, and haem in the bone marrow.
succinate|Succinate|C4H6O4|energy|C(CC(=O)O)C(=O)O|Oxidised by Complex II, the enzyme that belongs to two pathways at once.
fumarate|Fumarate|C4H4O4|energy|C(=C/C(=O)O)\\C(=O)O|The link between the urea cycle and the TCA cycle.
malate|L-Malate|C4H6O5|energy|C([C@@H](C(=O)O)O)C(=O)O|Carries electrons across the mitochondrial membrane in the malate-aspartate shuttle.
oaa|Oxaloacetate|C4H4O5|energy|C(C(=O)C(=O)O)C(=O)O|The cycle's partner molecule. When the liver spends it on glucose, acetyl-CoA is left over for ketones.
atp|ATP|C10H16N5O13P3|energy|C1=NC(=C2C(=N1)N(C=N2)[C@H]3[C@@H]([C@@H]([C@H](O3)COP(=O)(O)OP(=O)(O)OP(=O)(O)O)O)O)N|You turn over roughly your own body weight of this every day.
adp|ADP|C10H15N5O10P2|energy|C1=NC(=C2C(=N1)N(C=N2)[C@H]3[C@@H]([C@@H]([C@H](O3)COP(=O)(O)OP(=O)(O)O)O)O)N|The empty battery. Its arrival is what tells mitochondria to speed up.
amp|AMP|C10H14N5O7P|energy|C1=NC(=C2C(=N1)N(C=N2)[C@H]3[C@@H]([C@@H]([C@H](O3)COP(=O)(O)O)O)O)N|The low-fuel alarm. It switches on PFK-1 and AMPK.
camp|Cyclic AMP|C10H12N5O6P|signal|C1[C@@H]2[C@H]([C@H]([C@@H](O2)N3C=NC4=C(N=CN=C43)N)O)OP(=O)(O1)O|The second messenger of glucagon and adrenaline.
nad|NAD+|C21H27N7O14P2|energy|C1=CC(=C[N+](=C1)[C@H]2[C@@H]([C@@H]([C@H](O2)COP(=O)([O-])OP(=O)(O)OC[C@@H]3[C@H]([C@H]([C@@H](O3)N4C=NC5=C(N=CN=C54)N)O)O)O)O)C(=O)N|An empty electron carrier, built from niacin.
nadh|NADH|C21H29N7O14P2|energy|C1C=CN(C=C1C(=O)N)[C@H]2[C@@H]([C@@H]([C@H](O2)COP(=O)(O)OP(=O)(O)OC[C@@H]3[C@H]([C@H]([C@@H](O3)N4C=NC5=C(N=CN=C54)N)O)O)O)O|A loaded electron carrier, worth about 2.5 ATP.
nadph|NADPH|C21H30N7O17P3|energy|C1C=CN(C=C1C(=O)N)[C@H]2[C@@H]([C@@H]([C@H](O2)COP(=O)(O)OP(=O)(O)OC[C@@H]3[C@H]([C@H]([C@@H](O3)N4C=NC5=C(N=CN=C54)N)OP(=O)(O)O)O)O)O|NADH with one extra phosphate as a label: use for building and defence, not for burning.
fad|FAD|C27H33N9O15P2|energy|CC1=CC2=C(C=C1C)N(C3=NC(=O)NC(=O)C3=N2)C[C@@H]([C@@H]([C@@H](COP(=O)(O)OP(=O)(O)OC[C@@H]4[C@H]([C@H]([C@@H](O4)N5C=NC6=C(N=CN=C65)N)O)O)O)O)O|Made from riboflavin. As FADH2 it is worth about 1.5 ATP.
coq|Ubiquinone (coenzyme Q)|C19H26O4|energy|CC1=C(C(=O)C(=C(C1=O)OC)OC)C/C=C(\\C)/CCC=C(C)C|The greasy ferry inside the inner membrane. Shown with 2 of its 10 tail units.
coa|Coenzyme A|C21H36N7O16P3S|vitamin|CC(C)(COP(=O)(O)OP(=O)(O)OC[C@@H]1[C@H]([C@H]([C@@H](O1)N2C=NC3=C(N=CN=C32)N)O)OP(=O)(O)O)[C@H](C(=O)NCCC(=O)NCCS)O|A handle with a sulphur hook, built from pantothenic acid (B5).
pcr|Phosphocreatine|C4H10N3O5P|energy|CN(CC(=O)O)C(=N)NP(=O)(O)O|The sprinter's reserve: enough for a few seconds of maximal effort.
creatine|Creatine|C4H9N3O2|nitrogen|CN(CC(=O)O)C(=N)N|Made from arginine, glycine and a methyl group from SAM.
creatinine|Creatinine|C4H7N3O|nitrogen|CN1CC(=O)N=C1N|Leaks from muscle at a steady rate, so its blood level reports how well the kidneys filter.
palmitate|Palmitate (16:0)|C16H32O2|lipid|CCCCCCCCCCCCCCCC(=O)O|The first fatty acid you make, and about 106 ATP when you burn it.
oleate|Oleate (18:1)|C18H34O2|lipid|CCCCCCCC/C=C\\CCCCCCCC(=O)O|The kink from one cis double bond keeps olive oil liquid.
linoleate|Linoleate (18:2, omega-6)|C18H32O2|lipid|CCCCC/C=C\\C/C=C\\CCCCCCCC(=O)O|Essential. You cannot place a double bond beyond carbon 9.
arachidonate|Arachidonate (20:4)|C20H32O2|lipid|CCCCC/C=C\\C/C=C\\C/C=C\\C/C=C\\CCCC(=O)O|Parent of prostaglandins, thromboxanes and leukotrienes.
carnitine|L-Carnitine|C7H15NO3|lipid|C[N+](C)(C)C[C@@H](CC(=O)[O-])O|The ticket that lets long fatty acids into the mitochondrion.
acac|Acetoacetate|C4H6O3|lipid|CC(=O)CC(=O)O|A ketone body the starving brain is glad to see. The urine dipstick detects this one.
bhb|Beta-hydroxybutyrate|C4H8O3|lipid|C[C@H](CC(=O)O)O|The main ketone body in DKA, and the one the urine dipstick misses.
acetone|Acetone|C3H6O|lipid|CC(=O)C|The fruity smell on the breath in ketoacidosis.
mevalonate|Mevalonate|C6H12O4|lipid|C[C@@](CCO)(CC(=O)O)O|What HMG-CoA reductase makes and what statins stop.
squalene|Squalene|C30H50|lipid|CC(=CCC/C(=C/CC/C(=C/CC/C=C(/CC/C=C(/CCC=C(C)C)\\C)\\C)/C)/C)C|Thirty carbons in a line, about to fold into a steroid.
cholesterol|Cholesterol|C27H46O|lipid|C[C@H](CCCC(C)C)[C@H]1CC[C@@H]2[C@@]1(CC[C@H]3[C@H]2CC=C4[C@@]3(CC[C@@H](C4)O)C)C|Stiffens membranes and is the raw material of bile acids, vitamin D and steroid hormones.
cholate|Cholic acid|C24H40O5|lipid|C[C@H](CCC(=O)O)[C@H]1CC[C@@H]2[C@@]1([C@H](C[C@H]3[C@H]2[C@@H](C[C@H]4[C@@]3(CC[C@H](C4)O)C)O)O)C|A detergent made from cholesterol. One face loves water, the other loves fat.
tag|Triacylglycerol|C51H98O6|lipid|CCCCCCCCCCCCCCCC(=O)OCC(COC(=O)CCCCCCCCCCCCCCC)OC(=O)CCCCCCCCCCCCCCC|Three fatty acids on glycerol: the densest fuel store in the body, 9 kcal per gram.
pc|Phosphatidylcholine|C42H82NO8P|lipid|CCCCCCCCCCCCCCCC(=O)OC[C@H](COP(=O)([O-])OCC[N+](C)(C)C)OC(=O)CCCCCCC/C=C\\CCCCCCCC|The commonest membrane lipid, and the active part of lung surfactant when both tails are saturated.
ceramide|Ceramide|C34H67NO3|lipid|CCCCCCCCCCCCCCCC(=O)N[C@@H](CO)[C@@H](/C=C/CCCCCCCCCCCCC)O|The core of every sphingolipid. Storage diseases happen when what hangs on it cannot be removed.
pge2|Prostaglandin E2|C20H32O5|signal|CCCCC[C@@H](/C=C/[C@H]1[C@@H](CC(=O)[C@@H]1C/C=C\\CCCC(=O)O)O)O|Fever, pain and a protected stomach lining, all from one lipid.
txa2|Thromboxane A2|C20H32O5|signal|CCCCC[C@@H](/C=C/[C@@H]1[C@H]([C@@H]2C[C@@H](O2)O1)C/C=C\\CCCC(=O)O)O|Makes platelets clump. Low-dose aspirin is taken to stop it.
glycine|Glycine|C2H5NO2|amino|C(C(=O)O)N|The smallest. It fits where nothing else can, as in every third position of collagen.
alanine|Alanine|C3H7NO2|amino|C[C@@H](C(=O)O)N|Carries nitrogen from muscle to liver.
valine|Valine|C5H11NO2|amino|CC(C)[C@@H](C(=O)O)N|The greasy newcomer at position 6 of beta-globin in sickle cell disease.
leucine|Leucine|C6H13NO2|amino|CC(C)C[C@@H](C(=O)O)N|Purely ketogenic, and it accumulates in maple syrup urine disease.
isoleucine|Isoleucine|C6H13NO2|amino|CC[C@H](C)[C@@H](C(=O)O)N|Branched-chain, both glucogenic and ketogenic.
methionine|Methionine|C5H11NO2S|amino|CSCC[C@@H](C(=O)O)N|The start signal of every protein, and the parent of SAM.
proline|Proline|C5H9NO2|amino|C1C[C@H](NC1)C(=O)O|The bend. Its ring breaks helices and stiffens collagen.
phe|Phenylalanine|C9H11NO2|amino|C1=CC=C(C=C1)C[C@@H](C(=O)O)N|Builds up in phenylketonuria.
tyrosine|Tyrosine|C9H11NO3|amino|C1=CC(=CC=C1C[C@@H](C(=O)O)N)O|Parent of dopamine, adrenaline, thyroxine and melanin.
tryptophan|Tryptophan|C11H12N2O2|amino|C1=CC=C2C(=C1)C(=CN2)C[C@@H](C(=O)O)N|Parent of serotonin, melatonin and some of your niacin.
serine|Serine|C3H7NO3|amino|C([C@@H](C(=O)O)N)O|Its OH does the cutting in trypsin, and gets phosphorylated in signalling.
threonine|Threonine|C4H9NO3|amino|C[C@H]([C@@H](C(=O)O)N)O|Essential, with an OH that kinases like.
cysteine|Cysteine|C3H7NO2S|amino|C([C@@H](C(=O)O)N)S|Two of these make a disulphide bridge.
asparagine|Asparagine|C4H8N2O3|amino|C([C@@H](C(=O)O)N)C(=O)N|Some leukaemia cells cannot make it, so asparaginase starves them.
glutamine|Glutamine|C5H10N2O3|amino|C(CC(=O)N)[C@@H](C(=O)O)N|Safe transport for ammonia.
lysine|Lysine|C6H14N2O2|amino|C(CCN)C[C@@H](C(=O)O)N|Positive at blood pH. Purely ketogenic, like leucine.
arginine|Arginine|C6H14N4O2|amino|C(C[C@@H](C(=O)O)N)CN=C(N)N|Gives urea in the liver and nitric oxide in blood vessels.
histidine|Histidine|C6H9N3O2|amino|C1=C(NC=N1)C[C@@H](C(=O)O)N|pKa near 6, so it can take or give a proton in the body. It holds the iron in haemoglobin.
aspartate|Aspartate|C4H7NO4|amino|C([C@@H](C(=O)O)N)C(=O)O|Supplies the second nitrogen of urea.
glutamate|Glutamate|C5H9NO4|amino|C(CC(=O)O)[C@@H](C(=O)O)N|The hub of nitrogen metabolism, and an excitatory transmitter.
urea|Urea|CH4N2O|nitrogen|C(=O)(N)N|Two nitrogens, safely packaged and water soluble.
carbp|Carbamoyl phosphate|CH4NO5P|nitrogen|C(=O)(N)OP(=O)(O)O|Ammonia, activated and ready for the urea cycle.
ornithine|Ornithine|C5H12N2O2|nitrogen|C(C[C@@H](C(=O)O)N)CN|The carrier of the urea cycle, regenerated on every turn.
citrulline|Citrulline|C6H13N3O3|nitrogen|C(C[C@@H](C(=O)O)N)CNC(=O)N|Leaves the mitochondrion to finish the urea cycle in the cytosol.
argsucc|Argininosuccinate|C10H18N4O6|nitrogen|C(C[C@@H](C(=O)O)N)CN=C(N)N[C@@H](CC(=O)O)C(=O)O|Splits into arginine and fumarate.
hcy|Homocysteine|C4H9NO2S|nitrogen|C(CS)[C@@H](C(=O)O)N|Rises when B12, folate or B6 is short, and damages vessels.
sam|S-Adenosylmethionine|C15H22N6O5S|nitrogen|C[S+](CC[C@@H](C(=O)[O-])N)C[C@@H]1[C@H]([C@H]([C@@H](O1)N2C=NC3=C(N=CN=C32)N)O)O|The cell's universal methyl donor.
phepyr|Phenylpyruvate|C9H8O3|nitrogen|C1=CC=C(C=C1)CC(=O)C(=O)O|The ketone that gave phenylketonuria its name.
hga|Homogentisate|C8H8O4|nitrogen|C1=CC(=C(C=C1O)CC(=O)O)O|Turns black in air: the dark urine of alkaptonuria.
gsh|Glutathione|C10H17N3O6S|nitrogen|C(CC(=O)N[C@@H](CS)C(=O)NCC(=O)O)[C@@H](C(=O)O)N|Three amino acids with one job: mop up oxidants.
dopa|L-DOPA|C9H11NO4|signal|C1=CC(=C(C=C1C[C@@H](C(=O)O)N)O)O|Crosses into the brain when dopamine cannot.
dopamine|Dopamine|C8H11NO2|signal|C1=CC(=C(C=C1CCN)O)O|Lost from the substantia nigra in Parkinson disease.
noradrenaline|Noradrenaline|C8H11NO3|signal|C1=CC(=C(C=C1[C@H](CN)O)O)O|Making it takes vitamin C and copper.
adrenaline|Adrenaline|C9H13NO3|signal|CNC[C@@H](C1=CC(=C(C=C1)O)O)O|One methyl group, donated by SAM, turns noradrenaline into this.
serotonin|Serotonin|C10H12N2O|signal|C1=CC2=C(C=C1O)C(=CN2)CCN|Mostly made in the gut. Carcinoid tumours overproduce it.
melatonin|Melatonin|C13H16N2O2|signal|CC(=O)NCCC1=CNC2=C1C=C(C=C2)OC|The darkness hormone, two steps from serotonin.
histamine|Histamine|C5H9N3|signal|C1=C(NC=N1)CCN|One decarboxylation away from histidine.
gaba|GABA|C4H9NO2|signal|C(CC(=O)O)CN|The brain's main brake, made from glutamate with vitamin B6.
t4|Thyroxine (T4)|C15H11I4NO4|signal|C1=C(C=C(C(=C1I)OC2=CC(=C(C(=C2)I)O)I)I)C[C@@H](C(=O)O)N|Two tyrosines and four iodines.
t3|Triiodothyronine (T3)|C15H12I3NO4|signal|C1=CC(=C(C=C1OC2=C(C=C(C=C2I)C[C@@H](C(=O)O)N)I)I)O|One iodine fewer, and several times more active.
cortisol|Cortisol|C21H30O5|signal|C[C@]12CCC(=O)C=C1CC[C@@H]3[C@@H]2[C@H](C[C@]4([C@H]3CC[C@@]4(C(=O)CO)O)C)O|The stress steroid. It makes the liver build glucose.
testosterone|Testosterone|C19H28O2|signal|C[C@]12CC[C@H]3[C@H]([C@@H]1CC[C@@H]2O)CCC4=CC(=O)CC[C@]34C|Aromatase turns this into oestradiol.
estradiol|Oestradiol|C18H24O2|signal|C[C@]12CC[C@H]3[C@H]([C@@H]1CC[C@@H]2O)CCC4=C3C=CC(=C4)O|Testosterone with an aromatic ring.
aldosterone|Aldosterone|C21H28O5|signal|C[C@]12CCC(=O)C=C1CC[C@@H]3[C@@H]2[C@H](C[C@]4([C@H]3CC[C@@H]4C(=O)CO)C=O)O|Holds on to sodium and lets potassium go.
ala|Delta-aminolaevulinate (ALA)|C5H9NO3|haem|C(CC(=O)O)C(=O)CN|The first committed step of haem synthesis.
pbg|Porphobilinogen|C10H14N2O4|haem|C1=C(C(=C(N1)CN)CC(=O)O)CCC(=O)O|Four of these make a porphyrin ring. It fills the urine in acute intermittent porphyria.
ppix|Protoporphyrin IX|C34H34N4O4|haem|CC1=C(C2=CC3=NC(=CC4=C(C(=C(N4)C=C5C(=C(C(=N5)C=C1N2)C=C)C)C=C)C)C(=C3CCC(=O)O)C)CCC(=O)O|Haem without its iron.
biliverdin|Biliverdin|C33H34N4O6|haem|CC1=C(/C(=C/C2=N/C(=C\\C3=C(C(=C(N3)/C=C\\4/C(=C(C(=O)N4)C)C=C)C)CCC(=O)O)/C(=C2C)CCC(=O)O)/NC1=O)C=C|The green stage of a bruise.
bilirubin|Bilirubin|C33H36N4O6|haem|CC1=C(NC(=C1CCC(=O)O)CC2=C(C(=C(N2)/C=C\\3/C(=C(C(=O)N3)C=C)C)C)CCC(=O)O)/C=C\\4/C(=C(C(=O)N4)C)C=C|The yellow of jaundice. Folded on itself, it hides from water until the liver conjugates it.
adenine|Adenine|C5H5N5|nucleotide|C1=NC2=NC=NC(=C2N1)N|A purine. Pairs with T or U through two hydrogen bonds.
guanine|Guanine|C5H5N5O|nucleotide|C1=NC2=C(N1)C(=O)NC(=N2)N|A purine. Pairs with C through three hydrogen bonds.
cytosine|Cytosine|C4H5N3O|nucleotide|C1=C(NC(=O)N=C1)N|Loses its amino group by accident and becomes uracil: a mutation unless repaired.
thymine|Thymine|C5H6N2O2|nucleotide|CC1=CNC(=O)NC1=O|Uracil with a methyl group, paid for with folate.
uracil|Uracil|C4H4N2O2|nucleotide|C1=CNC(=O)NC1=O|RNA's partner for adenine.
imp|IMP|C10H13N4O8P|nucleotide|C1=NC2=C(C(=O)N1)N=CN2[C@H]3[C@@H]([C@@H]([C@H](O3)COP(=O)(O)O)O)O|The first purine nucleotide. AMP and GMP both come from it.
prpp|PRPP|C5H13O14P3|nucleotide|C([C@@H]1[C@H]([C@H]([C@H](O1)OP(=O)(O)OP(=O)(O)O)O)O)OP(=O)(O)O|Activated ribose, needed for making and for salvaging purines.
hypoxanthine|Hypoxanthine|C5H4N4O|nucleotide|C1=NC2=C(N1)C(=O)NC=N2|Salvaged by HGPRT, or oxidised towards uric acid.
xanthine|Xanthine|C5H4N4O2|nucleotide|C1=NC2=C(N1)C(=O)NC(=O)N2|One step short of uric acid.
urate|Uric acid|C5H4N4O3|nucleotide|C12=C(NC(=O)N1)NC(=O)NC2=O|Barely soluble. In a cold big toe it crystallises.
allopurinol|Allopurinol|C5H4N4O|drug|C1=C2C(=NC=NC2=O)NN1|A look-alike that jams xanthine oxidase.
methotrexate|Methotrexate|C20H22N8O5|drug|CN(CC1=CN=C2C(=N1)C(=NC(=N2)N)N)C3=CC=C(C=C3)C(=O)N[C@@H](CCC(=O)O)C(=O)O|A false folate that blocks dihydrofolate reductase.
fu|5-Fluorouracil|C4H3FN2O2|drug|C1=C(C(=O)NC(=O)N1)F|Uracil with a fluorine, a trap for thymidylate synthase.
retinol|Retinol (vitamin A)|C20H30O|vitamin|CC1=C(C(CCC1)(C)C)/C=C/C(=C/C=C/C(=C/CO)/C)/C|Eyes, skin and embryos depend on it.
retinal|11-cis-Retinal|C20H28O|vitamin|CC1=C(C(CCC1)(C)C)/C=C/C(=C/C=C\\C(=C\\C=O)\\C)/C|One photon straightens this bend, and you see.
vitd3|Cholecalciferol (D3)|C27H44O|vitamin|C[C@H](CCCC(C)C)[C@H]1CC[C@@H]\\2[C@@]1(CCC/C2=C\\C=C/3\\C[C@H](CCC3=C)O)C|Sunlight opens a ring of cholesterol's cousin to make this.
calcitriol|Calcitriol|C27H44O3|vitamin|C[C@H](CCCC(C)(C)O)[C@H]1CC[C@@H]\\2[C@@]1(CCC/C2=C\\C=C/3\\C[C@H](C[C@@H](C3=C)O)O)C|Active vitamin D: one OH added in the liver, the other in the kidney.
vite|Alpha-tocopherol (E)|C29H50O2|vitamin|CC1=C(C2=C(CC[C@@](O2)(C)CCC[C@H](C)CCC[C@H](C)CCCC(C)C)C(=C1O)C)C|Sits in membranes and stops lipid peroxidation in its tracks.
vitk|Phylloquinone (K1)|C31H46O2|vitamin|CC1=C(C(=O)C2=CC=CC=C2C1=O)C/C=C(\\C)/CCC[C@H](C)CCC[C@H](C)CCCC(C)C|Puts the calcium-gripping groups on clotting factors II, VII, IX and X.
vitc|Ascorbic acid (C)|C6H8O6|vitamin|C([C@@H]([C@@H]1C(=C(C(=O)O1)O)O)O)O|Keeps iron reduced so that collagen can be hydroxylated.
tpp|Thiamine pyrophosphate (B1)|C12H19N4O7P2S|vitamin|CC1=C(SC=[N+]1CC2=CN=C(N=C2N)C)CCOP(=O)(O)OP(=O)(O)O|Needed by PDH, alpha-KG dehydrogenase, the BCKA enzyme and transketolase.
riboflavin|Riboflavin (B2)|C17H20N4O6|vitamin|CC1=CC2=C(C=C1C)N(C3=NC(=O)NC(=O)C3=N2)C[C@@H]([C@@H]([C@@H](CO)O)O)O|Becomes FAD and FMN. It is why B-complex tablets turn urine yellow.
niacin|Niacin (B3)|C6H5NO2|vitamin|C1=CC(=CN=C1)C(=O)O|Becomes NAD+. Lack of it gives dermatitis, diarrhoea and dementia.
plp|Pyridoxal phosphate (B6)|C8H10NO6P|vitamin|CC1=NC=C(C(=C1O)C=O)COP(=O)(O)O|Holds the amino group in every transamination.
biotin|Biotin (B7)|C10H16N2O3S|vitamin|C1[C@H]2[C@@H]([C@@H](S1)CCCCC(=O)O)NC(=O)N2|Carries CO2 for carboxylases.
lipoate|Lipoic acid|C8H14O2S2|vitamin|C1CSS[C@@H]1CCCCC(=O)O|A swinging arm in the PDH complex. Arsenic grabs its sulphurs.
folate|Folic acid (B9)|C19H19N7O6|vitamin|C1=CC(=CC=C1C(=O)N[C@@H](CCC(=O)O)C(=O)O)NCC2=CN=C3C(=N2)C(=O)NC(=N3)N|Carries single carbons for DNA synthesis. Vital before and early in pregnancy.
atorva|Atorvastatin|C33H35FN2O5|drug|CC(C)C1=C(C(=C(N1CC[C@H](C[C@H](CC(=O)O)O)O)C2=CC=C(C=C2)F)C3=CC=CC=C3)C(=O)NC4=CC=CC=C4|Its tail imitates HMG-CoA and blocks the enzyme that needs it.
aspirin|Aspirin|C9H8O4|drug|CC(=O)OC1=CC=CC=C1C(=O)O|Donates its acetyl group to COX and disables it for good.
paracetamol|Paracetamol|C8H9NO2|drug|CC(=O)NC1=CC=C(C=C1)O|Safe until glutathione runs out.
metformin|Metformin|C4H11N5|drug|CN(C)C(=N)N=C(N)N|Slows glucose production by the liver.
warfarin|Warfarin|C19H16O4|drug|CC(=O)CC(C1=CC=CC=C1)C2=C(C3=CC=CC=C3OC2=O)O|Blocks the recycling of vitamin K.
penicillin|Penicillin G|C16H18N2O4S|drug|CC1([C@@H](N2[C@H](S1)[C@@H](C2=O)NC(=O)CC3=CC=CC=C3)C(=O)O)C|A strained four-atom ring that kills by breaking open at the right moment.
dnp|2,4-Dinitrophenol|C6H4N2O5|drug|C1=CC(=C(C=C1[N+](=O)[O-])[N+](=O)[O-])O|Carries protons across the inner membrane, so fuel becomes heat. It has killed people who took it to lose weight.
caffeine|Caffeine|C8H10N4O2|drug|CN1C=NC2=C1C(=O)N(C(=O)N2C)C|Sits in adenosine's seat, so the brain does not hear that it is tired.
ethanol|Ethanol|C2H6O|drug|CCO|Its oxidation floods the liver with NADH, which stops new glucose being made.
acetaldehyde|Acetaldehyde|C2H4O|drug|CC=O|The flush and the hangover.
water|Water|H2O|small|O|Bent, polar and everywhere: the medium of all of this.
co2|Carbon dioxide|CO2|small|O=C=O|The lungs breathe out about 13,000 mmol of it a day.
hco3|Bicarbonate|CH2O3|small|OC(=O)[O-]|The base that defends blood pH.
o2|Oxygen|O2|small|O=O|The final electron acceptor.
co|Carbon monoxide|CO|small|[C-]#[O+]|Binds haemoglobin more than 200 times as tightly as oxygen.
cyanide|Cyanide|CHN|small|C#N|Locks Complex IV, so cells suffocate in plenty of oxygen.
nh4|Ammonia|H3N|small|N|Toxic to the brain, so the liver never lets it linger.
h2o2|Hydrogen peroxide|H2O2|small|OO|Harmless in the hands of catalase, dangerous without it.
glycerol|Glycerol|C3H8O3|sugar|C(C(CO)O)O|The small backbone of fat. The liver can build glucose from it.
gal1p|Galactose 1-phosphate|C6H13O9P|sugar|C([C@@H]1[C@@H]([C@@H]([C@H]([C@H](O1)OP(=O)(O)O)O)O)O)O|Piles up in classic galactosaemia and starves the liver of phosphate.
f1p|Fructose 1-phosphate|C6H13O9P|sugar|C([C@@H]1[C@H]([C@@H]([C@](O1)(COP(=O)(O)O)O)O)O)O|Piles up in hereditary fructose intolerance and traps the cell's phosphate.
galactitol|Galactitol|C6H14O6|sugar|C([C@H]([C@@H]([C@@H]([C@H](CO)O)O)O)O)O|Made from spare galactose. It cannot leave the lens, draws in water and clouds the eye.
malonylcoa|Malonyl-CoA|C24H38N7O19P3S|energy|C(C(=O)O)C(=O)SCCNC(=O)CCNC(=O)[C@@H](C(C)(C)COP(=O)(O)OP(=O)(O)OC[C@@H]1[C@H]([C@H]([C@@H](O1)N2C=NC3=C(N=CN=C32)N)O)OP(=O)(O)O)O|The first brick of new fat. It also locks the door through which old fat goes to be burned.
hmgcoa|HMG-CoA|C27H44N7O20P3S|lipid|C[C@](CC(=O)O)(CC(=O)SCCNC(=O)CCNC(=O)[C@@H](C(C)(C)COP(=O)(O)OP(=O)(O)OC[C@@H]1[C@H]([C@H]([C@@H](O1)N2C=NC3=C(N=CN=C32)N)O)OP(=O)(O)O)O)O|A crossroads: one road leads to cholesterol, the other to ketones.
hg2|2-Hydroxyglutarate|C5H8O5|energy|C(CC(=O)O)[C@H](C(=O)O)O|Made by a changed isocitrate dehydrogenase in some tumours. It keeps cells from growing up.
fluoroacetate|Fluoroacetate|C2H3FO2|drug|C(C(=O)O)F|The poison of the gifblaar leaf. Harmless until the cell itself turns it into fluorocitrate.
fluorocitrate|Fluorocitrate|C6H7FO7|drug|O=C(O)C[C@@](O)(C(=O)O)[C@@H](F)C(=O)O|Jams aconitase, the second enzyme of the TCA cycle.
glucer|Glucocerebroside|C40H77NO8|lipid|CCCCCCCCCCCCCCCC(=O)N[C@@H](CO[C@H]1[C@@H]([C@H]([C@@H]([C@H](O1)CO)O)O)O)[C@@H](/C=C/CCCCCCCCCCCCC)O|A fat with a sugar on it. It fills the scavenger cells in Gaucher disease.
mma|Methylmalonic acid|C4H6O4|nitrogen|CC(C(=O)O)C(=O)O|Rises when vitamin B12 is short, but not when folate is. That tells the two apart.
benzoate|Benzoic acid|C7H6O2|drug|C1=CC=C(C=C1)C(=O)O|Picks up glycine and carries its nitrogen out in the urine. It helps when the urea cycle fails.
hippurate|Hippuric acid|C9H9NO3|nitrogen|C1=CC=C(C=C1)C(=O)NCC(=O)O|Benzoate with a glycine on its back: nitrogen leaving by the side door.
bh4|Tetrahydrobiopterin|C9H15N5O3|vitamin|C[C@@H]([C@@H]([C@H]1CNC2=C(N1)C(=O)NC(=N2)N)O)O|The helper that puts an OH on phenylalanine, tyrosine and tryptophan.
orotate|Orotic acid|C5H4N2O4|nucleotide|C1=C(NC(=O)NC1=O)C(=O)O|A half-finished pyrimidine. High in the urine when carbamoyl phosphate overflows.
dado|Deoxyadenosine|C10H13N5O3|nucleotide|C1[C@@H]([C@H](O[C@H]1N2C=NC3=C(N=CN=C32)N)CO)O|Poisons young lymphocytes when adenosine deaminase is missing.
azt|Zidovudine (AZT)|C10H13N5O4|drug|CC1=CN(C(=O)NC1=O)[C@H]2C[C@@H]([C@H](O2)CO)N=[N+]=[N-]|A thymidine with no place to add the next letter. It stops HIV from copying itself.
mp6|6-Mercaptopurine|C5H4N4S|drug|C1=NC2=C(N1)C(=S)N=CN2|A false purine against leukaemia. Allopurinol slows its removal, so the dose must be cut.
hydroxyurea|Hydroxyurea|CH4N2O2|drug|C(=O)(N)NO|Makes the body produce more fetal haemoglobin, which protects in sickle cell disease.
imatinib|Imatinib|C29H31N7O|drug|CC1=C(C=C(C=C1)NC(=O)C2=CC=C(C=C2)CN3CCN(CC3)C)NC4=NC=CC(=N4)C5=CN=CC=C5|Sits where ATP should sit in one runaway enzyme, and turned a deadly leukaemia into a treatable one.
primaquine|Primaquine|C15H21N3O|drug|CC(CCCN)NC1=C2C(=CC(=C1)OC)C=CC=N2|Clears malaria sleeping in the liver. Test for G6PD deficiency first.
menthol|Menthol|C10H20O|drug|C[C@@H]1CC[C@H]([C@@H](C1)O)C(C)C|The cool smell of mint and of many balms. Keep it away from newborns who may lack G6PD.
dicoumarol|Dicoumarol|C19H12O6|drug|C1=CC=C2C(=C1)C(=C(C(=O)O2)CC3=C(C4=CC=CC=C4OC3=O)O)O|Formed in mouldy sweet clover. It bled cattle to death and led to warfarin.
aflatoxin|Aflatoxin B1|C17H12O6|drug|COC1=C2C3=C(C(=O)CC3)C(=O)OC2=C4[C@@H]5C=CO[C@@H]5OC4=C1|Made by mould on damp maize and groundnuts. It harms the liver and changes a letter in p53.
hypoglycin|Hypoglycin A|C7H11NO2|drug|C=C1C[C@@H]1C[C@@H](C(=O)O)N|The poison of unripe ackee fruit. It stops the burning of fat, and blood sugar crashes.
methanol|Methanol|CH4O|drug|CO|Wood alcohol. The liver turns it into formic acid, which blinds.
formate|Formic acid|CH2O2|small|C(=O)O|What methanol becomes in the liver. It blocks Complex IV and poisons the nerve of the eye.
ach|Acetylcholine|C7H16NO2|signal|CC(=O)OCC[N+](C)(C)C|Tells muscles to contract and the heart to slow. An enzyme clears it within a thousandth of a second.
no|Nitric oxide|NO|signal|[N]=O|A gas that lives for seconds and tells blood vessels to relax.
'''
