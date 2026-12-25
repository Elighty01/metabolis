cd studio; P=out/prot; G=out/glb; mkdir -p $G
p(){ n=$1; shift; node pack.mjs $P/$n.glb $G/$n.glb "$@" | tail -1; }
p mito --t outer=9000,inner=34000,synthase=6000,dna=1200
p cell --t membrane=8000,cytosol=1800,nucleus=19000,rer=15000,ribosomes=5200,ser=5500,golgi=8000,vesicles=1500,mitochondria=20000,lysosomes=1500,peroxisomes=1500,lipid=1200,glycogen=4200
p artery --all 34000
p atps --t cring=8000,rotor=3600,alpha1=3000,beta1=3000,alpha2=3000,beta2=3000,alpha3=3000,beta3=3000,asub=2600,stalk=4200
p etc --t c1=9000,c2=4200,c3=8000,c4=6000,cytc=1500,ndh=1400
p gates --t glutL=3000,glutR=3000,nak=6500,irL=6000,irR=6000,chan0=1800,chan1=1800,chan2=1800,chan3=1800
p hb --t r_a1=6000,r_b1=6200,r_a2=6000,r_b2=6200,h_a1=2300,h_b1=2300,h_a2=2300,h_b2=2300,s_a1=3600,s_b1=3600,s_a2=3600,s_b2=3600
p collagen --t s_A=4500,s_B=4500,s_C=4500,r_A=1500,r_B=1500,r_C=1500
p insulin --t s_mono=3500,disulphides=1400
p igg --t heavy1=5500,heavy2=5500,light1=3000,light2=3000,sugar=1200
p gpcr --t r_receptor=9000,receptor=6000,galpha=6000,gbeta=4600,ggamma=1800,ligand=1600
p rhodopsin --t ribbon=11000,retinal=1300,surface=5500
p amylase --t surface=15000,ligand=4200,ribbon=13000
p dhfr --t ribbon=6500,nadp=2600,surface=4200
p src --t ribbon=9500,ligand=1800,surface=5500
p groel --t cis=11000,trans=11000,cap=4000
p pdc --all 28000
p ribosome --t lsu_rna=13000,lsu_protein=9000,ssu_rna=8500,ssu_protein=6500
p dna --t back_A=4200,back_B=4200,bases=7000
p dna40 --t back_A=9000,back_B=9000,bases=14000
p blood --t rbc=1700,sickle=1700,wbc=3200,platelet=700
p ldl --t heads=14000,tails=5000,core=9000,apob=5500 --crease 75
p lipid --t lipid=260,lipidk=260,chol=160 --crease 80
