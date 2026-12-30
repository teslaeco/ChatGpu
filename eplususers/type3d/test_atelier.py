"""Check the exported Atelier files byte-for-byte, without repairing the meshes."""
from io import BytesIO
import json
import struct
import unittest
from zipfile import ZipFile

import numpy as np
from PIL import Image
import trimesh

from atelier import COLLECTION, OUT, SIZE
from build import HERE
from test_type3d import unpack


class AtelierTests(unittest.TestCase):
    def test_bundle(self):
        names = {glyph: stem+'.glb' for stem,glyph,*_ in COLLECTION}
        self.assertEqual(''.join(names), 'AĆŁMORWŻ')
        self.assertEqual(''.join(p[0] for p in names.values()), 'ACLMORWZ')
        with ZipFile(OUT/'atelier.zip') as bundle:
            self.assertIsNone(bundle.testzip())
            self.assertCountEqual(bundle.namelist(),[*names.values(),'index.json','LICENSE-DejaVu.txt'])
            self.assertEqual(bundle.read('LICENSE-DejaVu.txt'),(HERE/'LICENSE-DejaVu.txt').read_bytes())
            index = json.loads(bundle.read('index.json'))
            self.assertEqual(set(index),set(names))
            for glyph,filename in names.items():
                with self.subTest(glyph=glyph):
                    blob = bundle.read(filename)
                    self.assertEqual(blob,(OUT/filename).read_bytes())
                    node,*_ = next(unpack(blob))
                    extras = node['extras']
                    self.assertEqual(index[glyph],dict(file=filename,material=extras['material'],
                                                       font=extras['font']))

    def test_textures_and_solids(self):
        textures = set()
        for stem,glyph,_,finish,metallic,roughness in COLLECTION:
            with self.subTest(glyph=glyph):
                data = (OUT/(stem+'.glb')).read_bytes()
                node,attrs,faces,base,lights = next(unpack(data))
                n, = struct.unpack_from('<I',data,12)
                doc = json.loads(data[20:20+n])
                self.assertEqual(len(doc['nodes']),1)
                self.assertEqual(node['extras']['glyph'],glyph)
                self.assertEqual(node['extras']['collection'],'Atelier')
                self.assertGreater(node['extras']['advance'],0)
                self.assertEqual(doc['materials'][0]['name'],finish)
                pbr = doc['materials'][0]['pbrMetallicRoughness']
                self.assertEqual(pbr['metallicFactor'],metallic)
                self.assertEqual(pbr['roughnessFactor'],roughness)
                self.assertFalse(any('uri' in item for item in doc['images']+doc['buffers']))
                xyz = attrs['POSITION']
                self.assertTrue(np.isfinite(xyz).all())
                self.assertLess(int(faces.max()),len(xyz))
                self.assertEqual(len(np.unique(faces)),len(xyz))
                mesh = trimesh.Trimesh(xyz,faces,process=False)
                self.assertTrue(mesh.is_watertight and mesh.is_winding_consistent)
                self.assertTrue(mesh.is_volume)
                self.assertGreater(mesh.area_faces.min(),0)
                bodies = mesh.split(only_watertight=False,repair=False)
                self.assertEqual(len(bodies),2 if glyph in 'ĆŻ' else 1)
                self.assertTrue(all(b.is_volume for b in bodies))
                self.assertEqual(len(np.unique(xyz[:,2])),8)
                np.testing.assert_allclose(np.linalg.norm(attrs['NORMAL'],axis=1),1,atol=1e-5)
                for field in ('TEXCOORD_0','COLOR_0'):
                    self.assertTrue(np.all((attrs[field]>=0)&(attrs[field]<=1)))
                for payload in (base,lights):
                    self.assertNotIn(payload,textures)
                    textures.add(payload)
                    with Image.open(BytesIO(payload)) as image:
                        self.assertEqual(image.format,'PNG')
                        self.assertEqual(image.size,(SIZE,SIZE))
                        self.assertGreater(np.asarray(image.convert('RGB')).std(),1)
        self.assertEqual(len(textures),16)


if __name__=='__main__':
    unittest.main()
