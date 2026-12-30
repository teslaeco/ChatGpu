"""Offline validation of the delivered files. Run python3 -m unittest test_type3d."""
from io import BytesIO
import json
import struct
import unittest
from zipfile import ZipFile

import numpy as np
from PIL import Image
import trimesh

from build import CHARS, HERE


def unpack(data):
    """Read back the actual stored float32 and uint16 buffers, without mesh repair."""
    magic, version, total, n, tag = struct.unpack_from('<4sIII4s',data)
    if (magic, version, total, tag) != (b'glTF', 2, len(data), b'JSON'):
        raise ValueError('Invalid GLB header')
    doc = json.loads(data[20:20+n])
    length, tag = struct.unpack_from('<I4s',data,20+n)
    if tag != b'BIN\0' or length != len(data)-28-n:
        raise ValueError('Invalid BIN chunk')
    blob = memoryview(data)[28+n:]

    def raw(index):
        item = doc['bufferViews'][index]
        return blob[item['byteOffset']:item['byteOffset']+item['byteLength']]

    def read(index):
        acc = doc['accessors'][index]
        dtype = {5126:'<f4', 5123:'<u2'}[acc['componentType']]
        cols = {'SCALAR':1,'VEC3':3,'VEC2':2}[acc['type']]
        return np.frombuffer(raw(acc['bufferView']),dtype=dtype).reshape(acc['count'],cols)

    def texture(item):
        tex = doc['textures'][item['index']]
        return bytes(raw(doc['images'][tex['source']]['bufferView']))

    for node in doc['nodes']:
        primitive, = doc['meshes'][node['mesh']]['primitives']
        material = doc['materials'][primitive['material']]
        attrs = {k:read(v) for k,v in primitive['attributes'].items()}
        yield (node, attrs, read(primitive['indices']).reshape(-1,3),
               texture(material['pbrMetallicRoughness']['baseColorTexture']),
               texture(material['emissiveTexture']))


class TypeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.table = list(unpack((HERE/'alphabet.glb').read_bytes()))
        cls.logo = list(unpack((HERE/'plus-users.glb').read_bytes()))
        cls.models = {node['extras']['glyph']:(attrs,faces,face,led)
                      for node,attrs,faces,face,led in cls.table}

    def test_layout_and_variants(self):
        self.assertEqual(len(self.table),129)
        self.assertCountEqual(self.models,CHARS)
        self.assertEqual(len({m[2] for m in self.models.values()}),129)
        self.assertEqual([m[0]['extras']['glyph'] for m in self.logo],list('+USER')+['S2'])
        self.assertAlmostEqual(np.ptp(self.models['H'][0]['POSITION'][:,1]),1.)
        for scene in [self.table,self.logo]:
            boxes = []
            for node,attrs,*_ in scene:
                points = attrs['POSITION']*node['scale'] + node['translation']
                low,high = points.min(0),points.max(0)
                for a,b in boxes:
                    self.assertTrue(np.any((low>b)|(high<a)),node['name'])
                boxes.append((low,high))
            if scene is self.logo:
                self.assertGreater(boxes[0][0][1],max(b[1] for a,b in boxes[1:]))

    def test_topology_and_maps(self):
        for key,(attrs,faces,face,led) in self.models.items():
            with self.subTest(key=key):
                xyz = attrs['POSITION']
                self.assertTrue(np.isfinite(xyz).all())
                self.assertLess(int(faces.max()),len(xyz))
                self.assertEqual(len(np.unique(faces)),len(xyz))
                np.testing.assert_allclose([xyz[:,2].min(),xyz[:,2].max()],[-.09,.09])
                self.assertEqual(len(np.unique(xyz[:,2])),8)
                mesh = trimesh.Trimesh(xyz,faces,process=False)
                self.assertTrue(mesh.is_watertight)
                self.assertTrue(mesh.is_winding_consistent)
                self.assertGreater(mesh.area_faces.min(),0)
                self.assertTrue(mesh.is_volume)
                for body in mesh.split(only_watertight=False,repair=False):
                    self.assertTrue(body.is_volume)
                uv = attrs['TEXCOORD_0']
                self.assertTrue(np.all((uv>=0)&(uv<=1)))
                np.testing.assert_allclose(np.linalg.norm(attrs['NORMAL'],axis=1),1,atol=1e-5)
                for payload in (face,led):
                    with Image.open(BytesIO(payload)) as img:
                        self.assertEqual(img.format,'PNG')
                        edge = 1024 if key in ('+','U','S','E','R','S2') else 384
                        self.assertEqual(img.size, (edge,edge))
                        self.assertIsNotNone(img.getbbox())

    def test_logo_and_archive_match_table(self):
        def compare(model):
            node,attrs,faces,face,led = model
            expected = self.models[node['extras']['glyph']]
            for kind,value in expected[0].items():
                np.testing.assert_array_equal(attrs[kind],value)
            np.testing.assert_array_equal(faces,expected[1])
            self.assertTrue(face==expected[2] and led==expected[3])

        for item in self.logo:
            compare(item)
        with ZipFile(HERE/'glyphs.zip') as archive:
            self.assertIsNone(archive.testzip())
            self.assertEqual(archive.read('plus-users.glb'), (HERE/'plus-users.glb').read_bytes())
            index = json.loads(archive.read('index.json'))
            self.assertCountEqual(index,CHARS)
            self.assertEqual(archive.read('LICENSE-DejaVu.txt'),(HERE/'LICENSE-DejaVu.txt').read_bytes())
            for key,name in index.items():
                item, = unpack(archive.read(name))
                self.assertEqual(item[0]['extras']['glyph'],key)
                compare(item)


if __name__=='__main__':
    unittest.main()
