"""Sorts the parts into layers, and into groups that share a colour and an explanation."""
import re,json
M=json.load(open('parts.json')); N={m[0]:m[1] for m in M}
SKIP=re.compile(r'penis|testis|epididymis|deferent|seminal|prostate|urethra|pubic hair|head hairs|eyebrows|ear$|central canal|cerebral aqueduct|ventricle, nsn|interventricular foramen|fourth ventricle|third ventricle|lateral ventricle|external anal|puborectalis|pubococcygeus|iliococcygeus|coccygeus|levator ani|choroid|septum pellucidum')
BRAIN=re.compile(r'gyrus|gyri|cerebell|cerebral|lobe precuneus|parietal lobule|occipital lobe|insula|thalam|hippocamp|amygdala|pallidus|putamen|caudate|callosum|commissure|fornix|capsule|pons|medulla|midbrain|colliculus|geniculate|habenula|mammillary|stria |tuber cinereum|lamina terminalis|peduncle|interpeduncular|optic |pineal|pituitary|white matter')
BONE=re.compile(r'vertebra$|\brib$|^(left|right) (femur|tibia|fibula|humerus|radius|ulna|scapula|clavicle|patella|talus|calcaneus|capitate|hamate|lunate|scaphoid|pisiform|triquetral|trapezium|trapezoid|mandible|maxilla)|^(atlas|axis|sacrum|manubrium|mandible|vomer|ethmoid|xiphoid process)$|bone|phalanx|body of sternum|concha')
CART=re.compile(r'cartilage|intervertebral disk|nasal cartilages'); TOOTH=re.compile(r'tooth'); GUM=re.compile('gingiva')
ART=re.compile(r'arter|aorta'); VEIN=re.compile(r'vein|vena cava|coronary sinus')
ORG={'lungs':r'lobe of (left|right)? ?lung|lobe of lung','airway':r'^trachea$|bronchus','liver':r'^liver$','gallbladder':r'^gallbladder$','stomach':r'^stomach$','spleen':r'^spleen$','pancreas':r'^pancreas|pancreatic duct','kidneys':r'(left|right) kidney$','adrenals':'adrenal','ureters':'ureter$','bladder':'urinary bladder','duodenum':'^duodenum','smallbowel':r'^(jejunum|ileum)$','colon':r'^colon|taenia|appendix|^rectum','oesophagus':'esophagus','thymus':'thymus','heart':r'wall of heart|valve|papillary muscle|interventricular septal$','eyes':'eyeball','diaphragm':'^diaphragm$'}
TENDON=re.compile(r'tendon$|calcaneal tendon|iliotibial|linea alba|aponeurosis|ligament|retinaculum|interosseous membrane|inguinal')
def layer(n):
    if SKIP.search(n): return None
    if n=='skin': return ('skin','skin')
    if BRAIN.search(n): return ('organs','brain')
    for k,r in ORG.items():
        if re.search(r,n): return ('organs',k)
    if TOOTH.search(n): return ('bones','teeth')
    if GUM.search(n): return ('bones','gum')
    if CART.search(n): return ('bones','cartilage')
    if BONE.search(n): return ('bones','bone')
    if VEIN.search(n) and 'thyroid' not in n: return ('vessels','veins')
    if ART.search(n): return ('vessels','arteries')
    if n in('celiac artery',): return ('vessels','arteries')
    if TENDON.search(n): return ('muscles','tendon')
    if re.search('labial part of mouth',n): return ('muscles','muscle')
    return ('muscles','muscle')
L={i:layer(n) for i,n in N.items()}
if __name__=='__main__':
    import collections; c=collections.defaultdict(list); [c[L[i]].append(N[i]) for i in N]; 
    for k in sorted(c,key=str): print(k,len(c[k]),'' if k in(('muscles','muscle'),('bones','bone')) else sorted(set(re.sub('(left|right) ?','',x) for x in c[k]))[:60])
    print(sorted(set(re.sub('(left|right) ?','',x) for x in c[('muscles','muscle')]) ) [:0])
