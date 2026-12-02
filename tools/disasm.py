"""Read-only ROM disassembly for evidence recovery; Capstone is a local tool."""
import sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent/'audio-extracted/tools/python'))
from capstone import Cs, CS_ARCH_M68K, CS_MODE_BIG_ENDIAN, CS_MODE_M68K_000
rom=(root.parent/'Alex Kidd in the Enchanted Castle (Europe) (Rev A).md').read_bytes()
start=int(sys.argv[1],16); end=int(sys.argv[2],16)
dis=Cs(CS_ARCH_M68K,CS_MODE_BIG_ENDIAN|CS_MODE_M68K_000)
for ins in dis.disasm(rom[start:end],start):
    print(f'{ins.address:06x}  {ins.bytes.hex():20} {ins.mnemonic:9} {ins.op_str}')
