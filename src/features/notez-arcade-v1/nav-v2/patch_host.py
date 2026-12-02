"""Give both idle-only HUD branches real Vue block boundaries when switching games."""


def patch(source: str) -> str:
    def one(old, new):
        nonlocal source
        if source.count(old) != 1:
            raise ValueError('Notez HUD anchor changed: ' + old)
        source = source.replace(old, new)

    # r = openBlock; d = createElementBlock. The existing arcade component and
    # the comment for the missing resource strip are already their own blocks.
    one('ne(bagArcadeHeader,{key:"arcade-head"})):e("div",Nm,',
        'ne(bagArcadeHeader,{key:"arcade-head"})):(r(),d("div",Nm,')
    one('],2)]),S.value?A("",!0):e("div",Pm,',
        '],2)])),S.value?A("",!0):(r(),d("div",Pm,')
    one('],10,Am)]),S.value?A("",!0):', '],10,Am)])),S.value?A("",!0):')
    return source
